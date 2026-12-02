import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';
import { isAxiosError } from 'axios';
import { api } from 'src/shared/api/axios';
import { useAuth } from 'src/features/auth/hooks/useAuth';
import { Button } from 'src/components/ui/button';
import { Card, CardContent } from 'src/components/ui/card';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from 'src/components/ui/dialog';
import { Input } from 'src/components/ui/input';
import { Label } from 'src/components/ui/label';
import { Switch } from 'src/components/ui/switch';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from 'src/components/ui/table';

type SubscriptionItem = { id: number; code: string; nameAr: string; nameEn: string; price: number; isAvailable: boolean; subscriptionClass: 'MAIN' | 'ADDITIONAL' };
type Form = { nameAr: string; nameEn: string; price: string; isAvailable: boolean; subscriptionClass: 'MAIN' | 'ADDITIONAL' };
const emptyForm = (): Form => ({ nameAr: '', nameEn: '', price: '', isAvailable: true, subscriptionClass: 'MAIN' });
const currency = new Intl.NumberFormat('ar-EG-u-nu-latn', { style: 'currency', currency: 'EGP' });

export default function SubscriptionManagementPage() {
  const { hasPermission } = useAuth();
  const canCreate = hasPermission('/subscription-management', 'CREATE');
  const canEdit = hasPermission('/subscription-management', 'WRITE');
  const [items, setItems] = useState<SubscriptionItem[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<SubscriptionItem | null>(null);
  const [form, setForm] = useState<Form>(emptyForm);
  const [saving, setSaving] = useState(false);
  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await api.get<{ data: SubscriptionItem[] }>('/subscription-catalog');
      if (!Array.isArray(response.data.data)) throw new Error('Invalid response');
      setItems(response.data.data);
    } catch {
      setError('تعذر تحميل الاشتراكات. تحقق من الاتصال والصلاحيات ثم حاول مرة أخرى.');
    } finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const openForm = (item?: SubscriptionItem) => {
    setEditing(item || null);
    setForm(item ? { nameAr: item.nameAr, nameEn: item.nameEn, price: String(item.price), isAvailable: Boolean(item.isAvailable), subscriptionClass: item.subscriptionClass } : emptyForm());
    setOpen(true);
  };
  const save = async () => {
    const price = form.price.trim();
    if (!form.nameAr.trim() || !form.nameEn.trim() || !/^(?:0|[1-9]\d{0,13})(?:\.\d{1,2})?$/.test(price)) {
      toast.error('أدخل الاسمين وسعراً صحيحاً غير سالب بحد أقصى منزلتين عشريتين.');
      return;
    }
    if (form.subscriptionClass === 'MAIN' && Number(price) <= 0) {
      toast.error('يجب أن يكون سعر الاشتراك الأساسي أكبر من صفر.');
      return;
    }
    setSaving(true);
    try {
      const payload = { ...form, nameAr: form.nameAr.trim(), nameEn: form.nameEn.trim(), price };
      if (editing) await api.put(`/subscription-catalog/${editing.id}`, payload);
      else await api.post('/subscription-catalog', payload);
      setOpen(false);
      toast.success('تم حفظ الاشتراك بنجاح.');
      await load();
    } catch (error) {
      toast.error(isAxiosError(error) ? error.response?.data?.message || 'تعذر حفظ الاشتراك.' : 'تعذر حفظ الاشتراك.');
    } finally { setSaving(false); }
  };
  const visibleItems = items.filter((item) => `${item.nameAr} ${item.nameEn} ${item.code}`.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));
  return (
    <main dir="rtl" className="space-y-5 text-right">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-bold">إدارة الاشتراكات</h1><p className="mt-1 text-sm text-muted-foreground">إضافة الاشتراكات وتعديل الأسعار وتحديد التوفر للعقود والطلبات الجديدة.</p></div>
        <div className="flex gap-2">
          <Button variant="outline" disabled={loading} onClick={() => void load()}><RefreshCw className="ml-2 h-4 w-4" />تحديث</Button>
          {canCreate && <Button onClick={() => openForm()}><Plus className="ml-2 h-4 w-4" />إضافة اشتراك</Button>}
        </div>
      </div>
      <Card><CardContent className="space-y-4 p-4">
        <Input className="max-w-sm" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="البحث باسم الاشتراك أو الكود" aria-label="البحث عن اشتراك" />
        <div className="overflow-x-auto rounded-lg border"><Table>
          <TableHeader><TableRow className="bg-muted/50 [&>th]:text-start [&>th]:font-bold [&>th]:text-foreground"><TableHead>اسم الاشتراك</TableHead><TableHead>الاسم بالإنجليزية</TableHead><TableHead>النوع</TableHead><TableHead>الاشتراك الشهري</TableHead><TableHead>التوفر</TableHead>{canEdit && <TableHead>الإجراء</TableHead>}</TableRow></TableHeader>
          <TableBody>
            {loading || error || !visibleItems.length ? <TableRow><TableCell colSpan={canEdit ? 6 : 5} className="py-10 text-center text-muted-foreground" role={error ? 'alert' : undefined}>{loading ? 'جارٍ تحميل الاشتراكات...' : error || (items.length ? 'لا توجد اشتراكات مطابقة للبحث.' : 'لا توجد اشتراكات في الكتالوج.')}</TableCell></TableRow> : visibleItems.map((item) => <TableRow key={item.id}>
              <TableCell className="font-medium">{item.nameAr}</TableCell><TableCell>{item.nameEn}</TableCell><TableCell>{item.subscriptionClass === 'MAIN' ? 'أساسي' : 'إضافي'}</TableCell><TableCell className="whitespace-nowrap">{currency.format(Number(item.price))}</TableCell><TableCell><span className={item.isAvailable ? 'text-emerald-700 dark:text-emerald-400' : 'text-muted-foreground'}>{item.isAvailable ? 'متاح' : 'غير متاح'}</span></TableCell>{canEdit && <TableCell><Button size="sm" variant="outline" onClick={() => openForm(item)}><Pencil className="ml-1 h-4 w-4" />تعديل</Button></TableCell>}
            </TableRow>)}
          </TableBody>
        </Table></div>
      </CardContent></Card>
      <Dialog open={open} onOpenChange={(value) => { if (!saving) setOpen(value); }}><DialogContent dir="rtl"><DialogHeader><DialogTitle>{editing ? 'تعديل الاشتراك' : 'إضافة اشتراك'}</DialogTitle></DialogHeader>
        <div className="grid gap-4">
          <div className="space-y-2"><Label htmlFor="subscription-class">نوع الاشتراك</Label><select id="subscription-class" className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={form.subscriptionClass} disabled={!!editing} onChange={(e) => setForm({ ...form, subscriptionClass: e.target.value as Form['subscriptionClass'] })}><option value="MAIN">أساسي</option><option value="ADDITIONAL">إضافي</option></select><p className="text-sm text-muted-foreground">{editing ? 'لا يمكن تغيير نوع الاشتراك بعد إنشائه.' : form.subscriptionClass === 'MAIN' ? 'الاشتراك الأساسي يظهر عند إضافة عقد جديد.' : 'يُحفظ الاشتراك الإضافي للربط لاحقاً ولا يرتبط بخدمة تلقائياً.'}</p></div>
          <p className="text-sm text-muted-foreground">لا يغيّر تعديل السعر أسعار العقود الحالية.</p>
          <div className="space-y-2"><Label htmlFor="subscription-name-ar">اسم الاشتراك بالعربية</Label><Input id="subscription-name-ar" maxLength={150} value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} /></div>
          <div className="space-y-2"><Label htmlFor="subscription-name-en">اسم الاشتراك بالإنجليزية</Label><Input id="subscription-name-en" maxLength={150} value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} /></div>
          <div className="space-y-2"><Label htmlFor="subscription-price">الاشتراك الشهري بالجنيه</Label><Input id="subscription-price" type="number" min="0" step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></div>
          <div className="flex items-center gap-3"><Switch id="subscription-available" checked={form.isAvailable} onCheckedChange={(value) => setForm({ ...form, isAvailable: value })} /><Label htmlFor="subscription-available">متاح للعقود والطلبات الجديدة</Label></div>
        </div><DialogFooter><Button variant="outline" disabled={saving} onClick={() => setOpen(false)}>إلغاء</Button><Button disabled={saving} onClick={() => void save()}>{saving ? 'جارٍ الحفظ...' : 'حفظ'}</Button></DialogFooter>
      </DialogContent></Dialog>
    </main>
  );
}
