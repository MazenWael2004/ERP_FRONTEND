import { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, Check, ChevronsUpDown } from 'lucide-react';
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
  const canWrite = hasPermission('/target-transfers', 'WRITE');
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

  return <main dir="rtl" className="target-transfer-page space-y-5">
    <div><h1 className="text-2xl font-bold">تحويل الأهداف </h1><p className="mt-1 text-sm text-muted-foreground">انقل جميع العملاء النشطين من مندوب إلى آخر.</p></div>
    <Card><CardContent className="target-transfer-controls p-4">
      <RepresentativePicker label="من المندوب" disabled={loading || saving} value={source} options={representatives} onChange={(value) => { setSource(value); setPreview(null); setNotice(''); }} />
      <RepresentativePicker label="إلى المندوب" disabled={loading || saving} value={destination} options={representatives.filter((rep) => Boolean(rep.can_receive) && String(rep.id) !== source)} onChange={(value) => { setDestination(value); setPreview(null); setNotice(''); }} />
      <Button type="button" onClick={() => void loadPreview()} disabled={!source || !destination || source === destination || loading || saving}>عرض العملاء</Button>
    </CardContent></Card>
    {error && <p role="alert" className="text-destructive">{error}</p>}
    {notice && <p role="status" className="target-transfer-notice">{notice}</p>}
    {preview && <Card><CardContent className="space-y-4 p-4">
      <div><h2 className="text-lg font-bold">العملاء المطلوب نقلهم</h2><p className="mt-1 text-sm">من: {sourceName} · إلى: {destinationName} · عدد العملاء: {preview.length}</p></div>
      <label className="target-transfer-field">بحث في المعاينة<Input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="كود العميل أو اسم العميل" /></label>
      <p className="text-sm text-muted-foreground">البحث للمعاينة فقط؛ سيتم نقل جميع العملاء المؤهلين.</p>
      <div className="overflow-x-auto"><table className="w-full min-w-[600px] text-right text-sm"><thead><tr>{['كود العميل', 'اسم العميل', 'الفرع', 'تاريخ التسليم'].map((label) => <th key={label} className="border-b p-3">{label}</th>)}</tr></thead><tbody>
        {visible.slice((page - 1) * 10, page * 10).map((row) => <tr key={row.id} className="border-b"><td className="p-3">{row.customer_code}</td><td className="p-3">{row.customer_name || '—'}</td><td className="p-3">{row.zone_name || '—'}</td><td className="p-3" dir="ltr">{row.target_assigned_at ? row.target_assigned_at.slice(0, 10).split('-').reverse().join('/') : '—'}</td></tr>)}
        {!visible.length && <tr><td colSpan={4} className="p-6 text-center">{preview.length ? 'لا توجد نتائج مطابقة للبحث.' : 'لا يوجد عملاء مؤهلون للنقل.'}</td></tr>}
      </tbody></table></div>
      <div className="target-transfer-actions"><span>عرض {visible.length ? (page - 1) * 10 + 1 : 0}–{Math.min(page * 10, visible.length)} من {visible.length}</span><Button variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>السابق</Button><span>{page} / {pages}</span><Button variant="outline" disabled={page >= pages} onClick={() => setPage(page + 1)}>التالي</Button></div>
      <div className="target-transfer-actions"><Button variant="outline" disabled={saving} onClick={() => setPreview(null)}>إلغاء</Button><Button disabled={!preview.length || !canWrite || saving} onClick={() => void transfer()}><ArrowLeftRight size={16} />{saving ? 'جارٍ النقل...' : 'نقل جميع العملاء'}</Button></div>
      {!canWrite && <p className="text-sm text-muted-foreground">ليس لديك صلاحية نقل العملاء.</p>}
    </CardContent></Card>}
  </main>;
}
