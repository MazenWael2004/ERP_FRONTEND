import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import Swal from 'sweetalert2';
import { Button } from 'src/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from 'src/components/ui/card';
import { Input } from 'src/components/ui/input';
import { Label } from 'src/components/ui/label';
import { Textarea } from 'src/components/ui/textarea';
import { api } from 'src/shared/api/axios';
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
  type TicketType,
} from '../api/ticketWorkflowService';

const label: Record<string, string> = {
  NEW: 'جديدة',
  OPEN: 'مفتوحة',
  ASSIGNED: 'تم الإسناد',
  IN_PROGRESS: 'قيد المعالجة',
  WAITING_CUSTOMER: 'بانتظار العميل',
  RESOLVED: 'تم الحل',
  CLOSED: 'مغلقة',
  CANCELLED: 'ملغاة',
  LOW: 'منخفضة',
  NORMAL: 'عادية',
  HIGH: 'مرتفعة',
  URGENT: 'عاجلة',
  TECHNICAL: 'دعم فني',
  BILLING: 'فواتير',
  COLLECTION: 'تحصيل',
  INSTALLATION: 'تركيب',
  COMPLAINT: 'شكوى',
  TRAINING: 'تدريب',
  INFORMATION: 'استفسار',
  OTHER: 'أخرى',
};
const statuses: TicketStatus[] = [
  'NEW',
  'OPEN',
  'ASSIGNED',
  'IN_PROGRESS',
  'WAITING_CUSTOMER',
  'RESOLVED',
  'CLOSED',
  'CANCELLED',
];
const ticketTypes: TicketType[] = [
  'TECHNICAL',
  'BILLING',
  'COLLECTION',
  'INSTALLATION',
  'COMPLAINT',
  'TRAINING',
  'INFORMATION',
  'OTHER',
];
const displayName = (ticket: Ticket) => ticket.customer_name_ar || ticket.customer_name_en || '—';
const fmt = (value?: string | null) =>
  value
    ? new Intl.DateTimeFormat('en-GB', {
        dateStyle: 'short',
        timeStyle: 'short',
        hour12: true,
      }).format(new Date(value))
    : '—';
const fileUrl = (path: string) =>
  `${String(api.defaults.baseURL || '').replace(/\/api\/v1\/?$/, '')}/${path.replace(/^\/+/, '')}`;

export default function TicketWorkflowWithEvidencePage() {
  const navigate = useNavigate();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [detail, setDetail] = useState<TicketDetails | null>(null);
  const [assignees, setAssignees] = useState<Assignee[]>([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [comment, setComment] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [saving, setSaving] = useState(false);
  const load = async () => {
    try {
      setTickets(await getTickets({ search: search || undefined, status: status || undefined }));
    } catch {
      await Swal.fire('تعذر التحميل', 'لم نتمكن من تحميل التذاكر.', 'error');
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
      setDetail(await getTicket(id));
      setComment('');
      setFiles([]);
    } catch {
      await Swal.fire('تعذر الفتح', 'لم نتمكن من تحميل تفاصيل التذكرة.', 'error');
    }
  };
  const actions = detail?.ticket.availableActions || [];
  const can = (action: string) => actions.includes(action);
  const save = async () => {
    if (!detail) return;
    setSaving(true);
    try {
      setDetail(
        await updateTicket(detail.ticket.id, {
          status: detail.ticket.status,
          assignedTo: detail.ticket.assigned_to || null,
          priority: detail.ticket.priority,
          ticketType: detail.ticket.ticket_type,
          resolutionNote: detail.ticket.resolution_note || '',
        }),
      );
      await load();
    } catch (e: any) {
      await Swal.fire(
        'تعذر الحفظ',
        e?.response?.data?.message || 'ليس لديك صلاحية لهذا الإجراء.',
        'error',
      );
    } finally {
      setSaving(false);
    }
  };
  const addComment = async () => {
    if (!detail || !comment.trim()) return;
    setSaving(true);
    try {
      setDetail(
        await addTicketComment(detail.ticket.id, { comment: comment.trim(), isInternal: true }),
      );
      setComment('');
    } catch {
      await Swal.fire('تعذر إضافة التعليق', 'ليس لديك صلاحية لإضافة ملاحظة.', 'error');
    } finally {
      setSaving(false);
    }
  };
  const upload = async () => {
    if (!detail || !files.length) return;
    setSaving(true);
    try {
      setDetail(await addTicketAttachments(detail.ticket.id, files));
      setFiles([]);
    } catch (e: any) {
      await Swal.fire(
        'تعذر رفع المرفقات',
        e?.response?.data?.message || 'يسمح فقط بـ PDF وJPG وPNG، حتى 5 ميجابايت للملف.',
        'error',
      );
    } finally {
      setSaving(false);
    }
  };
  return (
    <div dir="rtl" className="space-y-5 text-right">
      <div className="flex flex-wrap justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">متابعة التذاكر</h1>
          <p className="text-sm text-muted-foreground">
            إسناد التذكرة، متابعتها، وإرفاق أدلة الحل.
          </p>
        </div>
        <Button onClick={() => navigate('/create-ticket')}>إنشاء تذكرة</Button>
      </div>
      <Card>
        <CardContent className="flex flex-wrap gap-3 p-4">
          <Input
            className="max-w-sm"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="رقم التذكرة أو العميل أو العنوان"
            onKeyDown={(e) => e.key === 'Enter' && void load()}
          />
          <select
            className="h-10 rounded-md border border-input bg-background px-3"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="">كل الحالات</option>
            {statuses.map((s) => (
              <option key={s} value={s}>
                {label[s]}
              </option>
            ))}
          </select>
          <Button variant="outline" onClick={() => void load()}>
            بحث
          </Button>
        </CardContent>
      </Card>
      <Card className="overflow-hidden">
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full min-w-[900px] text-sm">
            <thead className="bg-muted">
              <tr>
                {['التذكرة', 'العميل', 'العنوان', 'الأولوية', 'المسند إليه', 'الحالة', ''].map(
                  (x) => (
                    <th key={x} className="px-4 py-3 text-right">
                      {x}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {tickets.map((t) => (
                <tr key={t.id} className="border-t">
                  <td className="px-4 py-3 font-medium" dir="ltr">
                    {t.ticket_number}
                  </td>
                  <td className="px-4 py-3">
                    {displayName(t)}
                    <small className="block">عقد #{t.contract_id}</small>
                  </td>
                  <td className="px-4 py-3">{t.subject}</td>
                  <td className="px-4 py-3">{label[t.priority]}</td>
                  <td className="px-4 py-3">{t.assigned_name_ar || t.assigned_name_en || '—'}</td>
                  <td className="px-4 py-3">{label[t.status]}</td>
                  <td className="px-4 py-3">
                    <Button size="sm" variant="outline" onClick={() => void open(t.id)}>
                      فتح
                    </Button>
                  </td>
                </tr>
              ))}
              {!tickets.length && (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-muted-foreground">
                    لا توجد تذاكر.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>
      {detail && (
        <Card className="border-primary/30">
          <CardHeader>
            <div className="flex justify-between gap-3">
              <CardTitle>
                {detail.ticket.ticket_number} — {detail.ticket.subject}
              </CardTitle>
              <Button variant="ghost" onClick={() => setDetail(null)}>
                إغلاق
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            <p className="whitespace-pre-wrap rounded bg-muted/50 p-3">
              {detail.ticket.description}
            </p>
            <div className="grid gap-4 md:grid-cols-3">
              {can('CLASSIFY') && (
                <div className="grid gap-2">
                  <Label>تصنيف التذكرة</Label>
                  <select
                    className="h-10 rounded border px-3"
                    value={detail.ticket.ticket_type}
                    onChange={(e) =>
                      setDetail({
                        ...detail,
                        ticket: { ...detail.ticket, ticket_type: e.target.value as TicketType },
                      })
                    }
                  >
                    {ticketTypes.map((t) => (
                      <option key={t} value={t}>
                        {label[t]}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              {(can('WORK') || can('RESOLVE') || can('CLOSE')) && (
                <div className="grid gap-2">
                  <Label>تحديث الحالة</Label>
                  <select
                    className="h-10 rounded border px-3"
                    value={detail.ticket.status}
                    onChange={(e) =>
                      setDetail({
                        ...detail,
                        ticket: { ...detail.ticket, status: e.target.value as TicketStatus },
                      })
                    }
                  >
                    {statuses.map((s) => (
                      <option key={s} value={s}>
                        {label[s]}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              {can('ASSIGN') && (
                <div className="grid gap-2">
                  <Label>إسناد التذكرة</Label>
                  <select
                    className="h-10 rounded border px-3"
                    value={detail.ticket.assigned_to || ''}
                    onChange={(e) =>
                      setDetail({
                        ...detail,
                        ticket: {
                          ...detail.ticket,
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
              )}
              {can('ESCALATE') && (
                <div className="grid gap-2">
                  <Label>الأولوية</Label>
                  <select
                    className="h-10 rounded border px-3"
                    value={detail.ticket.priority}
                    onChange={(e) =>
                      setDetail({
                        ...detail,
                        ticket: {
                          ...detail.ticket,
                          priority: e.target.value as Ticket['priority'],
                        },
                      })
                    }
                  >
                    {['LOW', 'NORMAL', 'HIGH', 'URGENT'].map((p) => (
                      <option key={p} value={p}>
                        {label[p]}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
            {(can('CLASSIFY') ||
              can('WORK') ||
              can('RESOLVE') ||
              can('CLOSE') ||
              can('ASSIGN') ||
              can('ESCALATE')) && (
              <div className="flex flex-wrap gap-3">
                <Input
                  className="max-w-md"
                  value={detail.ticket.resolution_note || ''}
                  onChange={(e) =>
                    setDetail({
                      ...detail,
                      ticket: { ...detail.ticket, resolution_note: e.target.value },
                    })
                  }
                  placeholder="إجراء الحل أو ملاحظة الإغلاق"
                />
                <Button onClick={() => void save()} disabled={saving}>
                  حفظ الإجراء
                </Button>
              </div>
            )}
            {can('COMMENT') && (
              <div className="space-y-2 border-t pt-4">
                <Label>ملاحظة متابعة</Label>
                <Textarea
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="اكتب ما تم عمله أو ما تحتاجه من العميل..."
                />
                <Button
                  variant="outline"
                  onClick={() => void addComment()}
                  disabled={saving || !comment.trim()}
                >
                  إضافة ملاحظة
                </Button>
              </div>
            )}
            <div className="space-y-3 border-t pt-4">
              <h3 className="font-semibold">المرفقات والأدلة</h3>
              {can('ATTACH') && (
                <div className="flex flex-wrap items-center gap-3">
                  <Input
                    className="max-w-md"
                    type="file"
                    accept=".pdf,image/jpeg,image/png"
                    multiple
                    onChange={(e) => setFiles(Array.from(e.target.files || []).slice(0, 5))}
                  />
                  <Button
                    variant="outline"
                    disabled={saving || !files.length}
                    onClick={() => void upload()}
                  >
                    رفع المرفقات
                  </Button>
                </div>
              )}
              {detail.attachments.length ? (
                <div className="grid gap-2 sm:grid-cols-2">
                  {detail.attachments.map((a) => (
                    <a
                      key={a.id}
                      href={fileUrl(a.file_path)}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded border p-3 hover:bg-muted"
                    >
                      <b>{a.file_name}</b>
                      <span className="block text-xs text-muted-foreground">
                        {a.uploaded_by_name_ar || '—'} — {fmt(a.created_at)}
                      </span>
                    </a>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">لا توجد مرفقات بعد.</p>
              )}
            </div>
            <div className="space-y-2 border-t pt-4">
              <h3 className="font-semibold">سجل المتابعة</h3>
              {detail.history.map((h) => (
                <div key={h.id} className="rounded border p-2 text-sm">
                  <b>{h.performed_by_name_ar || '—'}</b> — {h.action_code}
                  <span className="mr-2 text-xs text-muted-foreground">{fmt(h.created_at)}</span>
                  {h.notes && <p>{h.notes}</p>}
                </div>
              ))}
              {detail.comments.map((c) => (
                <div key={`c${c.id}`} className="rounded border border-dashed p-2 text-sm">
                  <b>{c.created_by_name_ar || '—'}</b>: {c.comment}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
