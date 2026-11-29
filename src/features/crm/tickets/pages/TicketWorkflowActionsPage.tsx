import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import Swal from 'sweetalert2';
import { Button } from 'src/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from 'src/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from 'src/components/ui/dialog';
import { Input } from 'src/components/ui/input';
import { Label } from 'src/components/ui/label';
import { Textarea } from 'src/components/ui/textarea';
import { api } from 'src/shared/api/axios';
import {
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

const text: Record<string, string> = {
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
const url = (path: string) =>
  `${String(api.defaults.baseURL || '').replace(/\/api\/v1\/?$/, '')}/${path.replace(/^\/+/, '')}`;
const client = (ticket: Ticket) => ticket.customer_name_ar || ticket.customer_name_en || '—';

export default function TicketWorkflowActionsPage() {
  const nav = useNavigate();
  const [rows, setRows] = useState<Ticket[]>([]);
  const [assignees, setAssignees] = useState<Assignee[]>([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [selected, setSelected] = useState<TicketDetails | null>(null);
  const [docs, setDocs] = useState<TicketDetails | null>(null);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const load = async () => {
    try {
      setRows(await getTickets({ search: search || undefined, status: status || undefined }));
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
  const details = async (id: number) => {
    try {
      setSelected(await getTicket(id));
      setNote('');
    } catch {
      await Swal.fire('تعذر الفتح', 'لم نتمكن من تحميل التذكرة.', 'error');
    }
  };
  const documents = async (id: number) => {
    try {
      setDocs(await getTicket(id));
    } catch {
      await Swal.fire('تعذر التحميل', 'لم نتمكن من تحميل المستندات.', 'error');
    }
  };
  const assign = async (ticket: Ticket) => {
    const options = assignees.reduce(
      (all, a) => ({ ...all, [a.id]: a.name_ar || a.name_en || `#${a.id}` }),
      {} as Record<number, string>,
    );
    const result = await Swal.fire({
      title: 'تعيين الفني',
      input: 'select',
      inputOptions: options,
      inputPlaceholder: 'اختر الفني',
      showCancelButton: true,
      confirmButtonText: 'تعيين',
      cancelButtonText: 'إلغاء',
      inputValidator: (v) => (!v ? 'اختر الفني أولاً' : undefined),
    });
    if (!result.isConfirmed) return;
    setSaving(true);
    try {
      await updateTicket(ticket.id, { assignedTo: Number(result.value), status: 'ASSIGNED' });
      await load();
      await Swal.fire('تم التعيين', 'تم إسناد التذكرة للفني.', 'success');
    } catch (e: any) {
      await Swal.fire('تعذر التعيين', e?.response?.data?.message || 'حاول مرة أخرى.', 'error');
    } finally {
      setSaving(false);
    }
  };
  const start = async (ticket: Ticket) => {
    setSaving(true);
    try {
      await updateTicket(ticket.id, { status: 'IN_PROGRESS' });
      await load();
      await details(ticket.id);
    } catch (e: any) {
      await Swal.fire(
        'تعذر استلام التذكرة',
        e?.response?.data?.message || 'حاول مرة أخرى.',
        'error',
      );
    } finally {
      setSaving(false);
    }
  };
  const save = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      setSelected(
        await updateTicket(selected.ticket.id, {
          status: selected.ticket.status,
          resolutionNote: selected.ticket.resolution_note || '',
        }),
      );
      await load();
    } catch (e: any) {
      await Swal.fire('تعذر الحفظ', e?.response?.data?.message || 'حاول مرة أخرى.', 'error');
    } finally {
      setSaving(false);
    }
  };
  const addNote = async () => {
    if (!selected || !note.trim()) return;
    setSaving(true);
    try {
      setSelected(
        await addTicketComment(selected.ticket.id, { comment: note.trim(), isInternal: true }),
      );
      setNote('');
    } catch (e: any) {
      await Swal.fire(
        'تعذر إضافة الملاحظة',
        e?.response?.data?.message || 'حاول مرة أخرى.',
        'error',
      );
    } finally {
      setSaving(false);
    }
  };
  const action = (ticket: Ticket) => {
    const a = ticket.availableActions || [];
    if (a.includes('ASSIGN'))
      return (
        <Button size="sm" onClick={() => void assign(ticket)} disabled={saving}>
          تعيين الفني
        </Button>
      );
    if (a.includes('WORK') && ticket.status === 'ASSIGNED')
      return (
        <Button size="sm" onClick={() => void start(ticket)} disabled={saving}>
          استلام التذكرة
        </Button>
      );
    if (a.includes('COMMENT'))
      return (
        <Button size="sm" variant="outline" onClick={() => void details(ticket.id)}>
          إضافة ملاحظة
        </Button>
      );
    if (a.includes('CLOSE'))
      return (
        <Button size="sm" onClick={() => void details(ticket.id)}>
          تأكيد الإغلاق
        </Button>
      );
    return (
      <Button size="sm" variant="outline" onClick={() => void details(ticket.id)}>
        متابعة
      </Button>
    );
  };
  return (
    <div dir="rtl" className="space-y-5 text-right">
      <div className="flex flex-wrap justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">متابعة التذاكر</h1>
          <p className="text-sm text-muted-foreground">كل دور يرى الإجراء المناسب له فقط.</p>
        </div>
        <Button onClick={() => nav('/create-ticket')}>إنشاء تذكرة</Button>
      </div>
      <Card>
        <CardContent className="flex flex-wrap gap-3 p-4">
          <Input
            className="max-w-sm"
            placeholder="بحث"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void load()}
          />
          <select
            className="h-10 rounded border px-3"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="">كل الحالات</option>
            {statuses.map((s) => (
              <option key={s} value={s}>
                {text[s]}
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
                {['التذكرة', 'العميل', 'العنوان', 'المسند إليه', 'الحالة', 'الإجراء', ''].map(
                  (h) => (
                    <th key={h} className="px-4 py-3 text-right">
                      {h}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {rows.map((t) => (
                <tr key={t.id} className="border-t">
                  <td dir="ltr" className="px-4 py-3 font-medium">
                    {t.ticket_number}
                  </td>
                  <td className="px-4 py-3">{client(t)}</td>
                  <td className="px-4 py-3">{t.subject}</td>
                  <td className="px-4 py-3">{t.assigned_name_ar || t.assigned_name_en || '—'}</td>
                  <td className="px-4 py-3">{text[t.status]}</td>
                  <td className="px-4 py-3">{action(t)}</td>
                  <td className="px-4 py-3">
                    <Button size="sm" variant="ghost" onClick={() => void documents(t.id)}>
                      عرض المستندات
                    </Button>
                  </td>
                </tr>
              ))}
              {!rows.length && (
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
      {selected && (
        <Card className="border-primary/30">
          <CardHeader>
            <CardTitle>
              {selected.ticket.ticket_number} — {selected.ticket.subject}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="rounded bg-muted/50 p-3">{selected.ticket.description}</p>
            <div className="grid gap-3 md:grid-cols-2">
              <div className="grid gap-2">
                <Label>الحالة</Label>
                <select
                  className="h-10 rounded border px-3"
                  value={selected.ticket.status}
                  onChange={(e) =>
                    setSelected({
                      ...selected,
                      ticket: { ...selected.ticket, status: e.target.value as TicketStatus },
                    })
                  }
                >
                  {statuses.map((s) => (
                    <option key={s} value={s}>
                      {text[s]}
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
            <Button onClick={() => void save()} disabled={saving}>
              حفظ التحديث
            </Button>
            <div className="border-t pt-4">
              <Label>إضافة ملاحظة</Label>
              <Textarea
                className="my-2"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="اكتب ما تم تنفيذه..."
              />
              <Button
                variant="outline"
                disabled={saving || !note.trim()}
                onClick={() => void addNote()}
              >
                إضافة ملاحظة
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
      <Dialog open={!!docs} onOpenChange={(open) => !open && setDocs(null)}>
        <DialogContent dir="rtl" className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>مستندات وأدلة التذكرة</DialogTitle>
          </DialogHeader>
          {docs?.attachments.length ? (
            <div className="grid gap-2">
              {docs.attachments.map((a) => (
                <a
                  key={a.id}
                  className="rounded border p-3 hover:bg-muted"
                  href={url(a.file_path)}
                  target="_blank"
                  rel="noreferrer"
                >
                  <b>{a.file_name}</b>
                  <span className="block text-xs text-muted-foreground">
                    {a.uploaded_by_name_ar || '—'}
                  </span>
                </a>
              ))}
            </div>
          ) : (
            <p className="text-muted-foreground">لا توجد مستندات أو صور مرفقة.</p>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
