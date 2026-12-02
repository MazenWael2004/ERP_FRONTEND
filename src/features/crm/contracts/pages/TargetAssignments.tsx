import { useCallback, useEffect, useMemo, useState } from 'react';
import { isAxiosError } from 'axios';
import { useNavigate } from 'react-router';
import { api } from 'src/shared/api/axios';
import { Button } from 'src/components/ui/button';
import { Card, CardContent } from 'src/components/ui/card';
import { Input } from 'src/components/ui/input';

type Contract = { id: number; customer_name_ar: string; zone_name_ar: string | null; activated_at: string | null; target_representative_id: number | null; representative_name: string | null };
type Representative = { id: number; name: string };

export default function TargetAssignments() {
  const navigate = useNavigate();
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [representatives, setRepresentatives] = useState<Representative[]>([]);
  const [selected, setSelected] = useState<Record<number, string>>({});
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const response = await api.get('/contract-workflow/target-assignments');
      const data = response.data?.data;
      if (!Array.isArray(data?.contracts) || !Array.isArray(data?.representatives)) throw new Error('Invalid response');
      setContracts(data.contracts); setRepresentatives(data.representatives);
      setSelected(Object.fromEntries(data.contracts.map((contract: Contract) => [contract.id, String(contract.target_representative_id || '')])));
    } catch (error) {
      const status = isAxiosError(error) ? error.response?.status : undefined;
      setError(status === 401 ? 'انتهت الجلسة. سجل الدخول مرة أخرى.'
        : status === 403 ? 'هذه الصفحة متاحة لحسابات خدمة العملاء ومدير النظام فقط.'
        : status === 404 ? 'واجهة تعيين العقود غير متاحة على الخادم (404). تحقق من نشر تحديث الخادم وإعادة تشغيله.'
        : status ? `تعذر تحميل العقود أو المندوبين من الخادم (${status}).`
        : isAxiosError(error) ? 'تعذر الاتصال بالخادم. تحقق من الاتصال ثم حاول مرة أخرى.'
        : 'استجاب الخادم ببيانات غير متوقعة.');
    }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const visible = useMemo(() => contracts.filter((contract) => `${contract.id} ${contract.customer_name_ar} ${contract.zone_name_ar || ''}`.toLowerCase().includes(search.trim().toLowerCase())), [contracts, search]);
  const assign = async (contract: Contract) => {
    const representativeId = Number(selected[contract.id]);
    if (!representativeId) return;
    setSaving(contract.id); setError(''); setNotice('');
    try {
      await api.post(`/contract-workflow/${contract.id}/target-assignment`, { representativeId });
      await load(); setNotice(`تم تعيين المندوب للعقد ${contract.id}.`);
    } catch (e: any) { setError(e?.response?.data?.message || 'تعذر تعيين المندوب.'); }
    finally { setSaving(null); }
  };
  return <main dir="rtl" className="space-y-5 p-4 md:p-6">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-bold">تعيين العقود للمندوبين</h1><p className="mt-1 text-sm text-muted-foreground">اختر مندوب الدعم الفني المسؤول عن كل عقد مفعل.</p></div><div className="flex gap-2"><Button variant="outline" onClick={() => navigate('/contract-follow-up')}>متابعة العقود</Button><Button variant="outline" onClick={() => void load()} disabled={loading}>تحديث</Button></div></div>
    <Card><CardContent className="space-y-4 p-4"><Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="بحث برقم العقد أو العميل أو المنطقة" className="max-w-md" />
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}{notice && <p role="status" className="text-sm text-emerald-700">{notice}</p>}
      <div className="overflow-x-auto rounded-lg border"><table className="w-full min-w-[850px] text-right text-sm"><thead className="bg-muted/50"><tr>{['رقم العقد','اسم العميل','المنطقة','تاريخ التفعيل','المندوب الحالي','اختيار المندوب','الإجراء'].map((label) => <th key={label} className="p-3 font-bold">{label}</th>)}</tr></thead><tbody>
        {loading || !visible.length ? <tr><td colSpan={7} className="p-8 text-center text-muted-foreground">{loading ? 'جاري التحميل...' : 'لا توجد عقود مطابقة.'}</td></tr> : visible.map((contract) => <tr key={contract.id} className="border-t"><td className="p-3">{contract.id}</td><td className="p-3">{contract.customer_name_ar}</td><td className="p-3">{contract.zone_name_ar || '—'}</td><td className="p-3">{contract.activated_at ? new Date(contract.activated_at).toLocaleDateString('en-GB') : '—'}</td><td className="p-3">{contract.representative_name || 'غير معين'}</td><td className="p-3"><select aria-label={`مندوب العقد ${contract.id}`} value={selected[contract.id] || ''} onChange={(event) => setSelected((current) => ({ ...current, [contract.id]: event.target.value }))} className="h-10 w-52 rounded-md border bg-background px-2"><option value="">اختر المندوب</option>{representatives.map((rep) => <option key={rep.id} value={rep.id}>{rep.name}</option>)}</select></td><td className="p-3"><Button size="sm" disabled={saving !== null || !selected[contract.id] || Number(selected[contract.id]) === contract.target_representative_id} onClick={() => void assign(contract)}>تعيين</Button></td></tr>)}
      </tbody></table></div>
    </CardContent></Card>
  </main>;
}
