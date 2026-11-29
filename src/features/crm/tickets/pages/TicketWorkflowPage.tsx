import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import Swal from 'sweetalert2';
import { Button } from 'src/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from 'src/components/ui/card';
import { Input } from 'src/components/ui/input';
import { Label } from 'src/components/ui/label';
import { Textarea } from 'src/components/ui/textarea';
import {
  addTicketAttachments,
  addTicketComment,
  getTicket,
  getTicketAssignees,
  getTickets,
  updateTicket,
  type Assignee,
  type Ticket,
  type TicketDetails,
  type TicketStatus,
} from '../api/ticketWorkflowService';

const labels: Record<string, string> = {
  NEW: 'جديدة',
  OPEN: 'مفتوحة',
  ASSIGNED: 'تم الإسناد',
  IN_PROGRESS: 'قيد المعالجة',
  WAITING_CUSTOMER: 'بانتظار العميل',
  RESOLVED: 'تم الحل',
  CLOSED: 'مغلقة',
  CANCELLED: 'ملغاة',
  TECHNICAL: 'دعم فني',
  BILLING: 'فواتير',
  COLLECTION: 'تحصيل',
  INSTALLATION: 'تركيب',
  COMPLAINT: 'شكوى',
  TRAINING: 'تدريب',
  INFORMATION: 'استفسار',
  OTHER: 'أخرى',
  LOW: 'منخفضة',
  NORMAL: 'عادية',
  HIGH: 'مرتفعة',
  URGENT: 'عاجلة',
};
const states: TicketStatus[] = [
  'NEW',
  'OPEN',
  'ASSIGNED',
  'IN_PROGRESS',
  'WAITING_CUSTOMER',
  'RESOLVED',
  'CLOSED',
  'CANCELLED',
];
const date = (v?: string | null) =>
  v
    ? new Intl.DateTimeFormat('en-GB', {
        dateStyle: 'short',
        timeStyle: 'short',
        hour12: true,
      }).format(new Date(v))
    : '—';
const name = (t: Ticket) => t.customer_name_ar || t.customer_name_en || '—';

export default function TicketWorkflowPage() {
  const nav = useNavigate();
  const [items, setItems] = useState<Ticket[]>([]);
  const [assignees, setAssignees] = useState<Assignee[]>([]);
  const [selected, setSelected] = useState<TicketDetails | null>(null);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [comment, setComment] = useState('');
  const [internal, setInternal] = useState(true);
  const [files, setFiles] = useState<File[]>([]);
  const [saving, setSaving] = useState(false);
  const load = async () => {
    setLoading(true);
    try {
      setItems(await getTickets({ search: search || undefined, status: status || undefined }));
    } catch {
      await Swal.fire('تعذر التحميل', 'لم نتمكن من تحميل التذاكر.', 'error');
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    void load();
    void getTicketAssignees()
      .then(setAssignees)
      .catch(() => undefined);
  }, [status]);
  const open = async (id: number) => {
    try {
      setSelected(await getTicket(id));
      setComment('');
      setFiles([]);
    } catch {
      await Swal.fire('تعذر الفتح', 'لم نتمكن من تحميل تفاصيل التذكرة.', 'error');
    }
  };
  const save = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      const updated = await updateTicket(selected.ticket.id, {
        status: selected.ticket.status,
        assignedTo: selected.ticket.assigned_to || null,
        resolutionNote: selected.ticket.resolution_note || '',
        priority: selected.ticket.priority,
      });
      setSelected(updated);
      await load();
    } catch (e: any) {
      await Swal.fire('تعذر الحفظ', e?.response?.data?.message || 'حاول مرة أخرى.', 'error');
    } finally {
      setSaving(false);
    }
  };
  const post = async () => {
    if (!selected || !comment.trim()) return;
    setSaving(true);
    try {
      setSelected(
        await addTicketComment(selected.ticket.id, {
          comment: comment.trim(),
          isInternal: internal,
        }),
      );
      setComment('');
    } catch {
      await Swal.fire('تعذر إضافة التعليق', 'حاول مرة أخرى.', 'error');
    } finally {
      setSaving(false);
    }
  };
  const upload = async () => {
    if (!selected || !files.length) return;
    setSaving(true);
    try {
      setSelected(await addTicketAttachments(selected.ticket.id, files));
      setFiles([]);
      await load();
    } catch (e: any) {
      await Swal.fire(
        'تعذر رفع المرفقات',
        e?.response?.data?.message || 'تأكد أن الملف PDF أو صورة وأقل من 5 ميجابايت.',
        'error',
      );
    } finally {
      setSaving(false);
    }
  };
  const metrics = useMemo(
    () => ({
      new: items.filter((x) => x.status === 'NEW').length,
      active: items.filter((x) =>
        ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'WAITING_CUSTOMER'].includes(x.status),
      ).length,
      done: items.filter((x) => ['RESOLVED', 'CLOSED'].includes(x.status)).length,
    }),
    [items],
  );
  return (
    <div dir="rtl" className="space-y-5 text-right">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">متابعة التذاكر</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            تابع الإسناد والحالة والتعليقات وسجل كل إجراء على التذكرة.
          </p>
        </div>
        <Button onClick={() => nav('/create-ticket')}>إنشاء تذكرة</Button>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        {[
          ['تذاكر جديدة', metrics.new],
          ['تذاكر قيد المتابعة', metrics.active],
          ['تم الحل أو الإغلاق', metrics.done],
        ].map(([l, v]) => (
          <Card key={String(l)}>
            <CardContent className="p-4">
              <p className="text-sm text-muted-foreground">{l}</p>
              <p dir="ltr" className="mt-1 text-2xl font-bold">
                {v}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>
      <Card>
        <CardContent className="flex flex-wrap gap-3 p-4">
          <Input
            className="max-w-sm"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void load()}
            placeholder="ابحث برقم التذكرة أو العميل أو العنوان"
          />
          <select
            className="h-10 rounded-md border border-input bg-background px-3"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="">كل الحالات</option>
            {states.map((s) => (
              <option key={s} value={s}>
                {labels[s]}
              </option>
            ))}
          </select>
          <Button variant="outline" onClick={() => void load()}>
            بحث
          </Button>
        </CardContent>
      </Card>
      <Card className="overflow-hidden">
        <CardHeader>
          <CardTitle>سجل التذاكر</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full min-w-[980px] text-sm">
            <thead className="bg-muted">
              <tr>
                {[
                  'رقم التذكرة',
                  'العميل',
                  'العنوان',
                  'النوع',
                  'الأولوية',
                  'المسند إليه',
                  'الحالة',
                  'وقت الفتح',
                  '',
                ].map((x) => (
                  <th key={x} className="px-4 py-3 text-right">
                    {x}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td className="p-8 text-center" colSpan={9}>
                    جارٍ التحميل...
                  </td>
                </tr>
              ) : items.length ? (
                items.map((t) => (
                  <tr key={t.id} className="border-t">
                    <td dir="ltr" className="px-4 py-3 font-medium">
                      {t.ticket_number}
                    </td>
                    <td className="px-4 py-3">
                      {name(t)}
                      <span className="block text-xs text-muted-foreground">
                        عقد #{t.contract_id}
                      </span>
                    </td>
                    <td className="max-w-60 truncate px-4 py-3">{t.subject}</td>
                    <td className="px-4 py-3">{labels[t.ticket_type]}</td>
                    <td className="px-4 py-3">{labels[t.priority]}</td>
                    <td className="px-4 py-3">{t.assigned_name_ar || t.assigned_name_en || '—'}</td>
                    <td className="px-4 py-3">{labels[t.status]}</td>
                    <td dir="ltr" className="px-4 py-3">
                      {date(t.opened_at)}
                    </td>
                    <td className="px-4 py-3">
                      <Button size="sm" variant="outline" onClick={() => void open(t.id)}>
                        متابعة
                      </Button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td className="p-8 text-center text-muted-foreground" colSpan={9}>
                    لا توجد تذاكر.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>
      {selected && (
        <Card className="border-primary/30">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle>
                {selected.ticket.ticket_number} — {selected.ticket.subject}
              </CardTitle>
              <Button variant="ghost" onClick={() => setSelected(null)}>
                إغلاق التفاصيل
              </Button>
            </div>
          </CardHeader>
          <CardContent className="grid gap-5">
            <p className="whitespace-pre-wrap rounded-md bg-muted/50 p-3 text-sm">
              {selected.ticket.description}
            </p>
            <div className="grid gap-4 md:grid-cols-3">
              <div className="grid gap-2">
                <Label>الحالة</Label>
                <select
                  className="h-10 rounded-md border border-input bg-background px-3"
                  value={selected.ticket.status}
                  onChange={(e) =>
                    setSelected({
                      ...selected,
                      ticket: { ...selected.ticket, status: e.target.value as TicketStatus },
                    })
                  }
                >
                  {states.map((s) => (
                    <option key={s} value={s}>
                      {labels[s]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid gap-2">
                <Label>إسناد إلى</Label>
                <select
                  className="h-10 rounded-md border border-input bg-background px-3"
                  value={selected.ticket.assigned_to || ''}
                  onChange={(e) =>
                    setSelected({
                      ...selected,
                      ticket: {
                        ...selected.ticket,
                        assigned_to: e.target.value ? Number(e.target.value) : null,
                      },
                    })
                  }
                >
                  <option value="">غير مسند</option>
                  {assignees.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name_ar || a.name_en}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid gap-2">
                <Label>إجراء الحل</Label>
                <Input
                  value={selected.ticket.resolution_note || ''}
                  onChange={(e) =>
                    setSelected({
                      ...selected,
                      ticket: { ...selected.ticket, resolution_note: e.target.value },
                    })
                  }
                />
              </div>
            </div>
            <Button className="w-fit" onClick={() => void save()} disabled={saving}>
              حفظ التحديث
            </Button>
            <div className="grid gap-3 border-t pt-4">
              <Label>إضافة تعليق</Label>
              <Textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="اكتب تحديثاً أو ملاحظة..."
              />
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={internal}
                  onChange={(e) => setInternal(e.target.checked)}
                />{' '}
                ملاحظة داخلية
              </label>
              <Button
                className="w-fit"
                variant="outline"
                onClick={() => void post()}
                disabled={saving || !comment.trim()}
              >
                إضافة تعليق
              </Button>
            </div>
            <div className="grid gap-2 border-t pt-4">
              <h3 className="font-semibold">سجل المتابعة</h3>
              {selected.history.map((h) => (
                <div key={h.id} className="rounded border p-2 text-sm">
                  <span className="font-medium">{h.performed_by_name_ar || '—'}</span> —{' '}
                  {h.action_code} {h.new_status ? `(${labels[h.new_status] || h.new_status})` : ''}
                  <span dir="ltr" className="mr-2 text-xs text-muted-foreground">
                    {date(h.created_at)}
                  </span>
                  {h.notes && <p className="mt-1 text-muted-foreground">{h.notes}</p>}
                </div>
              ))}
              {selected.comments.map((c) => (
                <div key={`c${c.id}`} className="rounded border border-dashed p-2 text-sm">
                  <b>{c.created_by_name_ar || '—'}</b>: {c.comment}
                  <span className="mr-2 text-xs text-muted-foreground">
                    {c.is_internal ? 'داخلي — ' : ''}
                    {date(c.created_at)}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
