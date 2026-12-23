import { useEffect, useMemo, useState } from 'react';
import { Popover, PopoverContent, PopoverTrigger } from 'src/components/ui/popover';
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from 'src/components/ui/command';
import { Check, ChevronsUpDown, WalletCards } from 'lucide-react';
import { Button } from 'src/components/ui/button';
import { SubscriptionCollectionDialog, type CollectionContract } from '../../collections/pages/SubscriptionCollections';
import { api } from 'src/shared/api/axios';
import { Card, CardContent } from 'src/components/ui/card';

const formatMonth = (value: string | null | undefined) => {
  const match = value?.match(/^(\d{4})-(\d{2})/);
  return match ? `${match[2]}/${match[1]}` : '—';
};

const PAGE_SIZE = 10;
const fields = {
  zone_name_ar: 'الفرع',
  governorate_name_ar: 'المحافظة',
  plan_name_ar: 'نوع الاشتراك',
  program_name_ar: 'البرنامج',
  representative_name: 'المندوب',
};
const normalize = (value: unknown) => String(value ?? '').toLowerCase()
  .replace(/[٠-٩]/g, digit => String(digit.charCodeAt(0) - 1632))
  .replace(/[أإآ]/g, 'ا').replace(/[ـً-ْ]/g, '');
const control = 'mt-1 h-9 w-full min-w-0 rounded-md border border-border bg-muted/20 px-2 text-sm font-normal text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20';

export default function AssignedContracts() {
  const [selected, setSelected] = useState<CollectionContract | null>(null);
  const [revision, setRevision] = useState(0);
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, updateFilters] = useState<Record<string, string>>(() => {
    const today = new Date().toLocaleDateString('sv-SE');
    return { from: `${today.slice(0, 7)}-01`, to: today };
  });
  const [page, setPage] = useState(1);
  const setFilters = (next: React.SetStateAction<Record<string, string>>) => {
    updateFilters(next);
    setPage(1);
  };
  const [openFilter, setOpenFilter] = useState<string | null>(null);
  const bind = (key: string) => ({
    value: filters[key] ?? '',
    className: control + ' block',
    onChange: (event: React.ChangeEvent<HTMLInputElement>) =>
      setFilters({ ...filters, [key]: event.target.value }),
  });
  const options = useMemo(() => Object.entries(fields).map(([key, label]) => ({
    key, label,
    values: Array.from(new Set<string>(rows.map(row => row[key]).filter(Boolean)))
      .sort((a, b) => a.localeCompare(b, 'ar')),
  })), [rows]);
  const filtered = useMemo(() => {
    const terms = normalize(filters.search).trim().split(/\s+/).filter(Boolean);
    return rows.filter(row => {
      if (options.some(({ key }) => filters[key] && row[key] !== filters[key])) return false;
      if (filters.month && row.next_subscription_due_date?.slice(0, 7) !== filters.month) return false;
      if (filters.from || filters.to) {
        if (!row.target_assigned_at) return false;
        const date = new Date(row.target_assigned_at).toLocaleDateString('sv-SE');
        if ((filters.from && date < filters.from) || (filters.to && date > filters.to)) return false;
      }
      if (!terms.length) return true;
      const text = normalize([row.customer_code, row.customer_name_ar].join(' '));
      return terms.every(term => text.includes(term));
    });
  }, [rows, filters, options]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const start = (currentPage - 1) * PAGE_SIZE;
  const pageRows = filtered.slice(start, start + PAGE_SIZE);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api
      .get('/contract-workflow/my-target-contracts')
      .then((response) => {
        if (!Array.isArray(response.data?.data)) throw new Error('Invalid response');
        if (active) setRows(response.data.data);
      })
      .catch(() => {
        if (active) setError('تعذر تحميل العقود المعينة.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [revision]);
  return (
    <main dir="rtl" className="space-y-5 p-4 md:p-6">
      <div>
        <h1 className="text-2xl font-bold">أهدافي</h1>
        {/* <p className="text-muted-foreground">
          العقود المفعّلة المسندة حاليًا · المبالغ بالجنيه المصري حسب شهر الاشتراك
        </p> */}
      </div>
      <Card>
        <CardContent className="@container p-3">
          <div className="grid gap-x-3 gap-y-2 text-xs font-medium text-muted-foreground @min-[340px]:grid-cols-2 @min-[550px]:grid-cols-3 @min-[880px]:grid-cols-5">
            <label className="min-w-0 @min-[340px]:col-span-2">بحث في العقود
              <input type="search" {...bind('search')} placeholder="كود العميل أو اسم العميل" />
            </label>
            {options.map(({ key, label, values }) => (
              <div key={key} className="min-w-0">
                <span>{label}</span>
                <Popover open={openFilter === key} onOpenChange={open => setOpenFilter(open ? key : null)}>
                  <PopoverTrigger asChild>
                    <button type="button" role="combobox" aria-expanded={openFilter === key}
                      aria-label={label + '، ' + (filters[key] || 'الكل')}
                      className={control + ' flex items-center justify-between gap-1 text-right'}>
                      <span className="truncate">{filters[key] || 'الكل'}</span>
                      <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" />
                    </button>
                  </PopoverTrigger>
                  <PopoverContent dir="rtl" align="start" className="w-[var(--radix-popover-trigger-width)] min-w-48 p-0">
                    <Command filter={(value, query) => normalize(value).includes(normalize(query.trim())) ? 1 : 0}>
                      <CommandInput aria-label={'بحث في ' + label} placeholder={'بحث في ' + label} />
                      <CommandList>
                        <CommandEmpty>لا توجد نتائج</CommandEmpty>
                        {['', ...values].map(value => (
                          <CommandItem key={value} value={value || 'الكل'}
                            onSelect={() => {
                              setFilters(current => ({ ...current, [key]: value }));
                              setOpenFilter(null);
                            }}>
                            {value || 'الكل'}
                            {(filters[key] || '') === value && <Check className="ms-auto size-4 text-primary" />}
                          </CommandItem>
                        ))}
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
              </div>
            ))}
            <label className="min-w-0">شهر التحصيل المطلوب
              <input type="month" {...bind('month')} />
            </label>
            <div className="contents">
              <label className="min-w-0">التسليم من
                <input type="date" max={filters.to} {...bind('from')} />
              </label>
              <label className="min-w-0">التسليم إلى
                <input type="date" min={filters.from} {...bind('to')} />
              </label>
            </div>
          </div>
          <div className="my-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span aria-live="polite">{!loading && !error && `عرض ${filtered.length} من ${rows.length} عقد`}</span>
            <Button variant="ghost" className="h-8 px-2 text-xs text-primary" disabled={!Object.values(filters).some(Boolean)} onClick={() => setFilters({})}>
              مسح الفلاتر
            </Button>
          </div>
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-max min-w-full whitespace-nowrap text-right text-sm">
              <thead className="bg-muted/50">
                <tr>
                  {[
                 
                    'كود العميل',
                    'اسم العميل',
                    'الفرع',
                    'المحافظة',
                    'المركز أو القسم',
                    'نوع الاشتراك',
                    'سعر الاشتراك',
                    'الشهر المطلوب تحصيله',
                    'آخر شهر مسدد',
                    'اسم البرنامج',
                    'تاريخ العقد',
                    'تاريخ التفعيل',
                    'مندوب الدعم الفني',
                    'المشرف',
                    'المدير',
                    'تاريخ التسليم',
                    'التحصيل',
                  ].map((heading) => (
                    <th className="p-3" key={heading}>
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {loading || error || !filtered.length ? (
                  <tr>
                    <td colSpan={18} className="p-8 text-center text-muted-foreground">
                      {loading ? 'جاري التحميل...' : error || (rows.length ? 'لا توجد عقود مطابقة للبحث والفلاتر.' : 'لا توجد عقود معينة.')}
                    </td>
                  </tr>
                ) : (
                  pageRows.map((row) => (
                    <tr className="border-t" key={row.id}>
                      <td className="p-3">{row.customer_code || '—'}</td>
                      <td className="p-3">{row.customer_name_ar}</td>
                      <td className="p-3">{row.zone_name_ar || '—'}</td>
                      <td className="p-3">{row.governorate_name_ar || '—'}</td>
                      <td className="p-3">{row.district_name_ar || '—'}</td>
                      <td className="p-3">{row.plan_name_ar || '—'}</td>
                      <td className="p-3">
                        {row.subscription_price != null
                          ? Number(row.subscription_price).toLocaleString('en-US', {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })
                          : '—'}
                      </td>
                      <td className="p-3">{formatMonth(row.next_subscription_due_date)}</td>
                      <td className="p-3">{formatMonth(row.last_paid_month)}</td>
                      <td className="p-3">{row.program_name_ar || '—'}</td>
                      <td className="p-3">
                        {row.contract_date
                          ? new Date(row.contract_date).toLocaleDateString('en-GB')
                          : '—'}
                      </td>
                      <td className="p-3">
                        {row.activated_at
                          ? new Date(row.activated_at).toLocaleDateString('en-GB')
                          : '—'}
                      </td>
                      <td className="p-3">{row.representative_name || '—'}</td>
                      <td className="p-3">{row.supervisor_name || '—'}</td>
                      <td className="p-3">{row.manager_name || '—'}</td>
                      <td className="p-3">
                        {row.target_assigned_at
                          ? new Date(row.target_assigned_at).toLocaleDateString('en-GB')
                          : '—'}
                      </td>
                      <td className="p-3">
                        <Button
                          className="min-h-[46px] shrink-0 gap-2 whitespace-nowrap rounded-xl"
                          aria-label={`تحصيل الاشتراكات للعقد ${row.id}`}
                          onClick={() => setSelected({
                            contractId: Number(row.id),
                            customerCode: String(row.customer_code ?? ''),
                            customerName: row.customer_name_ar || row.customer_code || String(row.id),
                            monthlyAmount: Number(row.subscription_price ?? 0),
                            nextDueDate: row.next_subscription_due_date,
                          })}
                        >
                          <WalletCards aria-hidden="true" />
                          تحصيل الاشتراكات
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {!loading && !error && pageCount > 1 && (
            <nav aria-label="صفحات العقود المسندة" className="mt-4 flex flex-wrap items-center justify-center gap-3 text-sm">
              <Button variant="outline" className="min-h-10 shrink-0" disabled={currentPage === 1}
                onClick={() => setPage(currentPage - 1)}>
                السابق
              </Button>
              <span aria-live="polite">صفحة {currentPage} من {pageCount}</span>
              <Button variant="outline" className="min-h-10 shrink-0" disabled={currentPage === pageCount}
                onClick={() => setPage(currentPage + 1)}>
                التالي
              </Button>
            </nav>
          )}
        </CardContent>
      </Card>
      {selected && (
        <SubscriptionCollectionDialog
          selected={selected}
          onClose={() => setSelected(null)}
          onCollected={() => setRevision(current => current + 1)}
        />
      )}
    </main>
  );
}
