import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import Swal from 'sweetalert2';
import { Button } from 'src/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from 'src/components/ui/card';
import { Input } from 'src/components/ui/input';
import { Label } from 'src/components/ui/label';
import { Textarea } from 'src/components/ui/textarea';
import {
  createTicket,
  getTicketContracts,
  type ContractOption,
  type TicketPriority,
  type TicketType,
} from '../api/ticketWorkflowService';

const types: Array<[TicketType, string]> = [
  ['TECHNICAL', 'دعم فني'],
  ['BILLING', 'فواتير'],
  ['COLLECTION', 'تحصيل'],
  ['INSTALLATION', 'تركيب'],
  ['COMPLAINT', 'شكوى'],
  ['TRAINING', 'تدريب'],
  ['INFORMATION', 'استفسار'],
  ['OTHER', 'أخرى'],
];
const priorities: Array<[TicketPriority, string]> = [
  ['LOW', 'منخفضة'],
  ['NORMAL', 'عادية'],
  ['HIGH', 'مرتفعة'],
  ['URGENT', 'عاجلة'],
];

export default function CreateTicketPage() {
  const navigate = useNavigate();
  const [contracts, setContracts] = useState<ContractOption[]>([]);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    contractId: '',
    ticketType: 'TECHNICAL' as TicketType,
    priority: 'NORMAL' as TicketPriority,
    subject: '',
    description: '',
  });
  useEffect(() => {
    void getTicketContracts()
      .then(setContracts)
      .catch(() => Swal.fire('تعذر التحميل', 'لم نتمكن من تحميل العقود.', 'error'));
  }, []);
  const submit = async () => {
    if (!form.contractId || !form.subject.trim() || !form.description.trim()) {
      await Swal.fire('بيانات ناقصة', 'اختر العقد وأدخل عنواناً ووصفاً للتذكرة.', 'warning');
      return;
    }
    setSaving(true);
    try {
      const result = await createTicket({
        contractId: Number(form.contractId),
        ticketType: form.ticketType,
        priority: form.priority,
        subject: form.subject.trim(),
        description: form.description.trim(),
      });
      await Swal.fire('تم إنشاء التذكرة', `رقم التذكرة: ${result.ticket.ticket_number}`, 'success');
      navigate('/tickets');
    } catch (e: any) {
      await Swal.fire(
        'تعذر إنشاء التذكرة',
        e?.response?.data?.message || e?.response?.data?.error?.message || 'حاول مرة أخرى.',
        'error',
      );
    } finally {
      setSaving(false);
    }
  };
  return (
    <div dir="rtl" className="mx-auto max-w-3xl space-y-6 text-right">
      <div>
        <h1 className="text-2xl font-bold">إنشاء تذكرة</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          سجّل طلب العميل أو المشكلة واربطها بالعقد الصحيح.
        </p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>بيانات التذكرة</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-5">
          <div className="grid gap-2">
            <Label>العميل والعقد *</Label>
            <select
              className="h-10 rounded-md border border-input bg-background px-3"
              value={form.contractId}
              onChange={(e) => setForm({ ...form, contractId: e.target.value })}
            >
              <option value="">اختر العقد</option>
              {contracts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.customer_name_ar || c.customer_name_en || '—'} — عقد #{c.id}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-2">
            <Label>اسم المشكلة*</Label>
            <Input
              maxLength={200}
              value={form.subject}
              onChange={(e) => setForm({ ...form, subject: e.target.value })}
              placeholder="مثال: الجهاز لا يعمل في الفرع"
            />
          </div>
          <div className="grid gap-2">
            <Label>وصف المشكلة *</Label>
            <Textarea
              className="min-h-32"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="اكتب تفاصيل طلب العميل والملاحظات المهمة."
            />
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label>نوع التذكرة</Label>
              <select
                className="h-10 rounded-md border border-input bg-background px-3"
                value={form.ticketType}
                onChange={(e) => setForm({ ...form, ticketType: e.target.value as TicketType })}
              >
                {types.map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-2">
              <Label>الأولوية</Label>
              <select
                className="h-10 rounded-md border border-input bg-background px-3"
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value as TicketPriority })}
              >
                {priorities.map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex gap-3">
            <Button onClick={() => void submit()} disabled={saving}>
              {saving ? 'جارٍ الإنشاء...' : 'إنشاء التذكرة'}
            </Button>
            <Button variant="outline" onClick={() => navigate('/tickets')}>
              إلغاء
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
