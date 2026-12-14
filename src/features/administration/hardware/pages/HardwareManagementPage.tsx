import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, RefreshCw, Search } from 'lucide-react';
import toast from 'react-hot-toast';
import { isAxiosError } from 'axios';
import { api } from 'src/shared/api/axios';
import { useAuth } from 'src/features/auth/hooks/useAuth';
import { Button } from 'src/components/ui/button';
import { Card, CardContent } from 'src/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from 'src/components/ui/dialog';
import { Input } from 'src/components/ui/input';
import { Label } from 'src/components/ui/label';
import { Switch } from 'src/components/ui/switch';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from 'src/components/ui/table';

type HardwareItem = {
  id: number;
  code: string;
  nameAr: string;
  nameEn: string;
  price: number;
  isAvailable: boolean;
};
type Form = { nameAr: string; nameEn: string; price: string; isAvailable: boolean };
const emptyForm = (): Form => ({ nameAr: '', nameEn: '', price: '', isAvailable: true });
const currency = new Intl.NumberFormat('ar-EG-u-nu-latn', { style: 'currency', currency: 'EGP' });

export default function HardwareManagementPage() {
  const { hasPermission } = useAuth();
  const canCreate = hasPermission('/hardware-management', 'READ');
  const canEdit = hasPermission('/hardware-management', 'READ');
  const [items, setItems] = useState<HardwareItem[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<HardwareItem | null>(null);
  const [form, setForm] = useState<Form>(emptyForm);
  const [saving, setSaving] = useState(false);
  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await api.get<{ data: HardwareItem[] }>('/hardware-catalog');
      if (!Array.isArray(response.data.data)) throw new Error('Invalid response');
      setItems(response.data.data);
    } catch {
      setError('تعذر تحميل الأجهزة. تحقق من الاتصال والصلاحيات ثم حاول مرة أخرى.');
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  const openForm = (item?: HardwareItem) => {
    setEditing(item || null);
    setForm(
      item
        ? {
            nameAr: item.nameAr,
            nameEn: item.nameEn,
            price: String(item.price),
            isAvailable: Boolean(item.isAvailable),
          }
        : emptyForm(),
    );
    setOpen(true);
  };
  const save = async () => {
    const price = form.price.trim();
    if (
      !form.nameAr.trim() ||
      !form.nameEn.trim() ||
      !/^(?:0|[1-9]\d{0,13})(?:\.\d{1,2})?$/.test(price)
    ) {
      toast.error('أدخل الاسمين وسعراً صحيحاً غير سالب بحد أقصى منزلتين عشريتين.');
      return;
    }
    setSaving(true);
    try {
      const payload = { ...form, nameAr: form.nameAr.trim(), nameEn: form.nameEn.trim(), price };
      if (editing) await api.put(`/hardware-catalog/${editing.id}`, payload);
      else await api.post('/hardware-catalog', payload);
      setOpen(false);
      toast.success('تم حفظ الجهاز بنجاح.');
      await load();
    } catch (error) {
      toast.error(
        isAxiosError(error)
          ? error.response?.data?.message || 'تعذر حفظ الجهاز.'
          : 'تعذر حفظ الجهاز.',
      );
    } finally {
      setSaving(false);
    }
  };
  const visibleItems = items.filter((item) =>
    `${item.nameAr} ${item.nameEn} ${item.code}`
      .toLocaleLowerCase()
      .includes(search.trim().toLocaleLowerCase()),
  );
  return (
    <main dir="rtl" className="min-w-0 space-y-5 p-2 text-right md:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">إدارة الأجهزة</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            أسعار الأجهزة وتوفرها للطلبات الجديدة
          </p>
        </div>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto [&>button]:min-h-11 [&>button]:shrink-0 [&>button]:rounded-xl max-sm:[&>button]:grow">
          <Button variant="outline" disabled={loading} onClick={() => void load()}>
            <RefreshCw className={loading ? "size-4 animate-spin" : "size-4"} />
            تحديث
          </Button>
          {canCreate && (
            <Button onClick={() => openForm()}>
              <Plus className="size-4" />
              إضافة جهاز
            </Button>
          )}
        </div>
      </div>
      <Card className="min-w-0 gap-0 overflow-hidden rounded-2xl p-0 shadow-sm">
        <CardContent className="min-w-0 p-0">
          <div className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="relative w-full sm:max-w-sm">
              <Search aria-hidden className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                className="h-11 rounded-xl bg-muted/30 pr-10"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="ابحث باسم الجهاز أو الكود"
                aria-label="البحث عن جهاز"
              />
            </div>
            {!loading && !error && (
              <span aria-live="polite" className="text-sm text-muted-foreground">
                عدد الأجهزة <b className="ms-1 text-foreground">{visibleItems.length}</b>
              </span>
            )}
          </div>
          <div className="border-t">
            <Table className="min-w-[600px] [&_td]:px-4 [&_td]:py-3 [&_th]:px-4">
              <TableHeader>
                <TableRow className="bg-muted/50 [&>th]:text-start [&>th]:font-bold [&>th]:text-foreground">
                  <TableHead>اسم الجهاز</TableHead>
                  <TableHead>كود الجهاز</TableHead>
                  <TableHead>السعر</TableHead>
                  <TableHead>التوفر</TableHead>
                  {canEdit && <TableHead>الإجراء</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading || error || !visibleItems.length ? (
                  <TableRow>
                    <TableCell
                      colSpan={canEdit ? 5 : 4}
                      className="py-10 text-center text-muted-foreground"
                      role={error ? 'alert' : undefined}
                    >
                      {loading
                        ? 'جارٍ تحميل الأجهزة...'
                        : error ||
                          (items.length
                            ? 'لا توجد أجهزة مطابقة للبحث.'
                            : 'لا توجد أجهزة في الكتالوج.')}
                    </TableCell>
                  </TableRow>
                ) : (
                  visibleItems.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="max-w-xs whitespace-normal break-words">
                        <div className="font-semibold">{item.nameAr}</div>
                        <div dir="ltr" className="mt-1 text-right text-xs text-muted-foreground">{item.nameEn}</div>
                      </TableCell>
                      <TableCell><bdi className="text-xs text-muted-foreground">{item.code || '—'}</bdi></TableCell>
                      <TableCell className="whitespace-nowrap font-semibold tabular-nums">
                        {currency.format(Number(item.price))}
                      </TableCell>
                      <TableCell>
                        <span
                          className={
                            item.isAvailable
                              ? 'inline-flex rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                              : 'inline-flex rounded-full bg-muted px-3 py-1 text-xs font-semibold text-muted-foreground'
                          }
                        >
                          {item.isAvailable ? 'متاح' : 'غير متاح'}
                        </span>
                      </TableCell>
                      {canEdit && (
                        <TableCell>
                          <Button className="min-h-10 min-w-24 shrink-0 rounded-lg" variant="outline" onClick={() => openForm(item)}>
                            <Pencil className="size-4" />
                            تعديل
                          </Button>
                        </TableCell>
                      )}
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
      <Dialog
        open={open}
        onOpenChange={(value) => {
          if (!saving) setOpen(value);
        }}
      >
        <DialogContent dir="rtl" className="max-h-[92dvh] w-[94vw] grid-cols-1 grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden rounded-2xl p-4 sm:p-6">
          <DialogHeader className="shrink-0 pr-8 text-right">
            <DialogTitle>{editing ? 'تعديل الجهاز' : 'إضافة جهاز'}</DialogTitle>
          </DialogHeader>
          <div className="grid min-h-0 gap-4 overflow-y-auto overscroll-contain p-1 [&_input]:min-h-11 [&_input]:rounded-lg [&_input]:bg-muted/30">
            <div className="space-y-2">
              <Label htmlFor="hardware-name-ar">اسم الجهاز بالعربية</Label>
              <Input
                id="hardware-name-ar"
                maxLength={150}
                value={form.nameAr}
                onChange={(e) => setForm({ ...form, nameAr: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="hardware-name-en">اسم الجهاز بالإنجليزية</Label>
              <Input
                dir="ltr" id="hardware-name-en"
                maxLength={150}
                value={form.nameEn}
                onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="hardware-price">السعر بالجنيه</Label>
              <Input
                id="hardware-price"
                type="number"
                min="0"
                step="0.01"
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
              />
            </div>
            <div className="flex items-center gap-3 rounded-xl border bg-muted/30 p-3">
              <Switch
                dir="ltr" id="hardware-available"
                checked={form.isAvailable}
                onCheckedChange={(value) => setForm({ ...form, isAvailable: value })}
              />
              <Label htmlFor="hardware-available">متاح للطلبات الجديدة</Label>
            </div>
          </div>
          <DialogFooter className="mt-0 shrink-0 flex-wrap gap-2 space-x-0 border-t pt-4 [&>button]:min-h-11 [&>button]:min-w-24 [&>button]:shrink-0 [&>button]:rounded-xl max-sm:[&>button]:grow">
            <Button variant="outline" disabled={saving} onClick={() => setOpen(false)}>
              إلغاء
            </Button>
            <Button disabled={saving} onClick={() => void save()}>
              {saving ? 'جارٍ الحفظ...' : 'حفظ'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  );
}
