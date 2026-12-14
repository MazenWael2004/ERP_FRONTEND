import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowLeftRight, Check, ChevronsUpDown, Eye, Info, Loader2, Search, Users } from 'lucide-react';
import Swal from 'sweetalert2';
import { api } from 'src/shared/api/axios';
import { useAuth } from 'src/features/auth/hooks/useAuth';
import { Button } from 'src/components/ui/button';
import { Card, CardContent } from 'src/components/ui/card';
import { Input } from 'src/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from 'src/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from 'src/components/ui/command';
import './target-transfers.css';

type Representative = { id: number; name: string; can_receive: boolean | number };
type Contract = { id: number; customer_code: string; customer_name: string | null; zone_name: string | null; target_assigned_at: string | null };

function RepresentativePicker({ label, value, options, onChange, disabled }: { label: string; value: string; options: Representative[]; onChange: (value: string) => void; disabled: boolean }) {
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => String(option.id) === value);
  return <div className="target-transfer-field">
    <span>{label}</span>
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild><Button type="button" variant="outline" role="combobox" aria-label={label} aria-expanded={open} disabled={disabled} className="target-transfer-select">
        <span className="truncate">{selected?.name || 'اختر المندوب'}</span><ChevronsUpDown size={16} />
      </Button></PopoverTrigger>
      <PopoverContent dir="rtl" align="start" className="target-transfer-popover w-[var(--radix-popover-trigger-width)] p-0">
        <Command><CommandInput placeholder="ابحث عن مندوب..." /><CommandList><CommandEmpty>لا توجد نتائج.</CommandEmpty><CommandGroup>
          {options.map((option) => <CommandItem key={option.id} value={`${option.name} ${option.id}`} onSelect={() => { onChange(String(option.id)); setOpen(false); }}>
            <Check className={String(option.id) === value ? 'ml-2 opacity-100' : 'ml-2 opacity-0'} size={16} />{option.name}
          </CommandItem>)}
        </CommandGroup></CommandList></Command>
      </PopoverContent>
    </Popover>
  </div>;
}

export default function TargetTransfersPage() {
  const { hasPermission } = useAuth();
  const canWrite = hasPermission('/target-transfers', 'READ');
  const [representatives, setRepresentatives] = useState<Representative[]>([]);
  const [source, setSource] = useState('');
  const [destination, setDestination] = useState('');
  const [preview, setPreview] = useState<Contract[] | null>(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    api.get('/contract-workflow/target-transfers', { signal: controller.signal }).then((response) => {
      setRepresentatives(response.data.data.representatives);
    }).catch(() => { if (!controller.signal.aborted) setError('تعذر تحميل قائمة المندوبين.'); });
    return () => controller.abort();
  }, []);

  const sourceName = representatives.find((rep) => String(rep.id) === source)?.name || '';
  const destinationName = representatives.find((rep) => String(rep.id) === destination)?.name || '';
  const visible = useMemo(() => (preview || []).filter((row) =>
    `${row.customer_code} ${row.customer_name || ''}`.toLowerCase().includes(search.trim().toLowerCase())), [preview, search]);
  const pages = Math.max(1, Math.ceil(visible.length / 10));

  const loadPreview = async () => {
    setError(''); setNotice(''); setLoading(true); setPreview(null);
    try {
      const response = await api.get('/contract-workflow/target-transfers', { params: { sourceId: source } });
      setRepresentatives(response.data.data.representatives);
      setPreview(response.data.data.contracts);
      setSearch(''); setPage(1);
    } catch { setError('تعذر تحميل العملاء. حاول مرة أخرى.'); }
    finally { setLoading(false); }
  };

  const transfer = async () => {
    if (!preview?.length || !canWrite || saving) return;
    const result = await Swal.fire({
      title: 'تأكيد نقل العملاء',
      text: `سيتم نقل ${preview.length} عميل من ${sourceName} إلى ${destinationName}. هل تريد المتابعة؟`,
      icon: 'question', showCancelButton: true, confirmButtonText: 'نقل العملاء', cancelButtonText: 'إلغاء',
    });
    if (!result.isConfirmed) return;
    setSaving(true); setError(''); setNotice('');
    try {
      const response = await api.post('/contract-workflow/target-transfers', {
        sourceId: Number(source), destinationId: Number(destination), contractIds: preview.map((row) => row.id),
      });
      setNotice(`تم نقل ${response.data.data.transferredCount} عميل من ${sourceName} إلى ${destinationName}.`);
      setPreview(null);
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.response?.data?.error?.message || 'تعذر نقل العملاء.');
      if (err?.response?.status === 409) setPreview(null);
    } finally { setSaving(false); }
  };

  const first = (page - 1) * 10;
  const busy = loading || saving;

  return (
    <main dir="rtl" className="target-transfer-page min-w-0 space-y-5 p-2 text-right md:p-5">
      <header>
        <h1 className="text-2xl font-bold">تحويل الأهداف</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          اختر المندوبين وراجع قائمة العملاء قبل تأكيد النقل.
        </p>
      </header>

      <Card className="min-w-0 gap-0 rounded-2xl p-0 shadow-sm">
        <CardContent className="target-transfer-controls">
          <RepresentativePicker
            label="المندوب الحالي"
            disabled={busy}
            value={source}
            options={representatives}
            onChange={(value) => {
              setSource(value);
              if (value === destination) setDestination('');
              setPreview(null);
              setNotice('');
            }}
          />
          <span className="target-transfer-direction" aria-hidden="true"><ArrowLeft size={19} /></span>
          <RepresentativePicker
            label="المندوب المستلم"
            disabled={busy}
            value={destination}
            options={representatives.filter((rep) => Boolean(rep.can_receive) && String(rep.id) !== source)}
            onChange={(value) => { setDestination(value); setPreview(null); setNotice(''); }}
          />
          <Button
            type="button"
            onClick={() => void loadPreview()}
            disabled={!source || !destinationName || source === destination || busy}
          >
            {loading ? <Loader2 className="animate-spin" /> : <Eye />}
            {loading ? 'جارٍ التحميل...' : 'عرض العملاء'}
          </Button>
        </CardContent>
      </Card>

      {error && <p role="alert" className="rounded-xl bg-destructive/10 p-4 text-sm text-destructive">{error}</p>}
      {notice && (
        <p role="status" className="flex items-center gap-2 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
          <Check size={18} />{notice}
        </p>
      )}

      {!preview && !notice && !error && (
        <div role="status" className="flex flex-col items-center gap-2 rounded-2xl border border-dashed bg-card/50 px-4 py-10 text-center">
          <span className="mb-1 rounded-2xl bg-primary/10 p-3 text-primary">
            {loading ? <Loader2 className="animate-spin" /> : <Users />}
          </span>
          <h2 className="font-semibold">{loading ? 'جارٍ تحميل العملاء...' : 'معاينة العملاء'}</h2>
          {!loading && <p className="text-sm text-muted-foreground">اضغط على «عرض العملاء» لمراجعة جميع العملاء المؤهلين للنقل.</p>}
        </div>
      )}

      {preview && (
        <Card className="min-w-0 gap-0 overflow-hidden rounded-2xl p-0 shadow-sm">
          <CardContent className="min-w-0 p-0">
            <div className="flex flex-wrap items-center justify-between gap-4 p-5">
              <div className="min-w-0">
                <h2 className="flex items-center gap-2 text-lg font-bold">
                  العملاء المطلوب نقلهم
                  <span className="rounded-full bg-primary/10 px-3 py-1 text-sm text-primary">{preview.length}</span>
                </h2>
                <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                  <bdi>{sourceName}</bdi><ArrowLeft size={16} className="text-primary" /><bdi>{destinationName}</bdi>
                </p>
              </div>
              {!!preview.length && (
                <label className="relative w-full sm:max-w-xs">
                  <Search size={17} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input type="search" aria-label="بحث في المعاينة" value={search}
                    onChange={(event) => { setSearch(event.target.value); setPage(1); }}
                    placeholder="كود العميل أو اسم العميل" />
                </label>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[580px] text-right text-sm">
                <thead>
                  <tr>{['كود العميل', 'اسم العميل', 'الفرع', 'تاريخ التسليم'].map((label) => <th key={label}>{label}</th>)}</tr>
                </thead>
                <tbody>
                  {visible.slice(first, first + 10).map((row) => (
                    <tr key={row.id} className="hover:bg-muted/30">
                      <td><bdi className="rounded-md bg-muted px-2 py-1 text-xs font-semibold">{row.customer_code}</bdi></td>
                      <td className="font-semibold">{row.customer_name || '—'}</td>
                      <td>{row.zone_name || '—'}</td>
                      <td dir="ltr" className="text-right tabular-nums">{row.target_assigned_at ? row.target_assigned_at.slice(0, 10).split('-').reverse().join('/') : '—'}</td>
                    </tr>
                  ))}
                  {!visible.length && (
                    <tr><td colSpan={4} className="text-center text-muted-foreground">
                      {preview.length ? 'لا توجد نتائج مطابقة للبحث.' : 'لا يوجد عملاء مؤهلون للنقل.'}
                    </td></tr>
                  )}
                </tbody>
              </table>
            </div>
            {pages > 1 && (
              <nav aria-label="صفحات العملاء" className="target-transfer-actions border-b px-5 py-3 text-sm">
                <span className="me-auto text-muted-foreground">عرض {first + 1}–{Math.min(first + 10, visible.length)} من {visible.length}</span>
                <Button variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>السابق</Button>
                <span>{page} / {pages}</span>
                <Button variant="outline" disabled={page >= pages} onClick={() => setPage(page + 1)}>التالي</Button>
              </nav>
            )}
            <footer className="flex flex-wrap items-center justify-between gap-4 p-5">
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <Info size={17} className="shrink-0 text-primary" />
                {!canWrite ? 'ليس لديك صلاحية نقل العملاء.' : 'البحث يغيّر المعاينة فقط. يشمل النقل كل العملاء المؤهلين.'}
              </p>
              <div className="target-transfer-actions">
                <Button variant="outline" disabled={saving} onClick={() => setPreview(null)}>إلغاء</Button>
                <Button disabled={!preview.length || !canWrite || !destinationName || saving} onClick={() => void transfer()}>
                  {saving ? <Loader2 className="animate-spin" /> : <ArrowLeftRight />}
                  {saving ? 'جارٍ النقل...' : `نقل جميع العملاء (${preview.length})`}
                </Button>
              </div>
            </footer>
          </CardContent>
        </Card>
      )}
    </main>
  );
}
