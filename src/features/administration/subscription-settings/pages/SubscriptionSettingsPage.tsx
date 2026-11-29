import { useCallback, useEffect, useState, type ReactNode } from 'react';
import toast from 'react-hot-toast';
import { Loader2, Percent, Save, ShieldCheck } from 'lucide-react';
import { api } from 'src/shared/api/axios';
import { Button } from 'src/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from 'src/components/ui/card';
import { Input } from 'src/components/ui/input';
import { Label } from 'src/components/ui/label';
import { Switch } from 'src/components/ui/switch';

type SubscriptionPolicy = {
  annualIncreasePercent: number;
  annualIncreaseEnabled: boolean;
  updatedAt?: string | null;
};

const defaults: SubscriptionPolicy = {
  annualIncreasePercent: 10,
  annualIncreaseEnabled: true,
};

function Field({ label, hint, children }: { label: string; hint: string; children: ReactNode }) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <div className="mb-3">
        <Label className="text-base font-semibold">{label}</Label>
        <p className="mt-1 text-sm text-muted-foreground">{hint}</p>
      </div>
      {children}
    </div>
  );
}

export default function SubscriptionSettingsPage() {
  const [policy, setPolicy] = useState<SubscriptionPolicy>(defaults);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api.get('/operational-settings/subscriptions');
      setPolicy({ ...defaults, ...(response.data?.data || response.data) });
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'تعذر تحميل سياسات الاشتراكات.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const setNumber = (key: 'annualIncreasePercent', value: string) => {
    setPolicy((current) => ({ ...current, [key]: value === '' ? 0 : Number(value) }));
  };

  const save = async () => {
    if (
      !Number.isFinite(policy.annualIncreasePercent) ||
      policy.annualIncreasePercent < 0 ||
      policy.annualIncreasePercent > 100
    )
      return toast.error('نسبة الزيادة السنوية يجب أن تكون من 0% إلى 100%.');
    setSaving(true);
    try {
      const response = await api.put('/operational-settings/subscriptions', policy);
      setPolicy({ ...defaults, ...(response.data?.data || response.data) });
      toast.success('تم حفظ سياسات الاشتراكات بنجاح.');
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'تعذر حفظ سياسات الاشتراكات.');
    } finally {
      setSaving(false);
    }
  };

  if (loading)
    return (
      <div className="flex min-h-[320px] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-primary" />
      </div>
    );

  return (
    <div dir="rtl" className="w-full space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="mb-1 text-sm font-medium text-primary">إدارة إعدادات وسياسات التشغيل</p>
          <h1 className="text-2xl font-bold">إعدادات الاشتراكات</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            التحكم في سياسات الاشتراكات الشهرية المعتمدة في التشغيل والفوترة.
          </p>
        </div>
        <Button onClick={() => void save()} disabled={saving} className="min-w-36">
          <Save className="ml-2 h-4 w-4" />
          {saving ? 'جارٍ الحفظ...' : 'حفظ التغييرات'}
        </Button>
      </div>
      <Card>
        <CardHeader className="border-b bg-muted/20">
          <CardTitle>سياسة الزيادة السنوية</CardTitle>
          <CardDescription className="mt-1">
            تُطبّق على أسعار الاشتراكات في كتالوج الخدمات فقط، ولا تغيّر أسعار العقود أو الفواتير
            القائمة.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 p-5 lg:grid-cols-2">
          <Field
            label="نسبة الزيادة السنوية"
            hint="النسبة التي ستُضاف إلى أسعار الاشتراك النشطة مع بداية العام الجديد."
          >
            <div className="flex items-center gap-3">
              <Input
                className="max-w-36"
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={policy.annualIncreasePercent}
                disabled={!policy.annualIncreaseEnabled}
                onChange={(e) => setNumber('annualIncreasePercent', e.target.value)}
              />
              <Percent className="h-4 w-4 text-muted-foreground" />
            </div>
          </Field>
          <Field
            label="تفعيل الزيادة السنوية"
            hint="تُنفّذ تلقائيًا في 1 يناير، 00:05 بتوقيت القاهرة."
          >
            <div className="flex items-center justify-between">
              <span className={`rounded-full px-3 py-1 text-sm font-semibold ${policy.annualIncreaseEnabled ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                {policy.annualIncreaseEnabled ? 'مفعّلة' : 'متوقفة'}
              </span>
              <Switch
                className="data-[state=checked]:bg-emerald-600 data-[state=unchecked]:bg-rose-500"
                checked={policy.annualIncreaseEnabled}
                onCheckedChange={(annualIncreaseEnabled) =>
                  setPolicy((current) => ({ ...current, annualIncreaseEnabled }))
                }
              />
            </div>
          </Field>
        </CardContent>
      </Card>
      {/* <div className="flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0" />
        <p className="text-sm leading-6">
          هذه السياسات محصورة في مستخدمي الإدارة المخولين. تسجل المنظومة آخر تعديل لسهولة المراجعة
          التشغيلية.
        </p>
      </div> */}
    </div>
  );
}
