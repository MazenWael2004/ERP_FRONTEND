import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import Swal from 'sweetalert2';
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
import { Textarea } from 'src/components/ui/textarea';
import {
  addTicketComment,
  assignTicketTechnician,
  getTicket,
  getTicketTechnicians,
  getTickets,
  updateTicket,
  type Assignee,
  type TechnicianHierarchy,
  type Ticket,
  type TicketDetails,
} from '../api/ticketWorkflowService';

const name = (x: Assignee) => x.name_ar || x.name_en || `#${x.id}`;
export default function TicketWorkflowHierarchyPage() {
  const nav = useNavigate();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [search, setSearch] = useState('');
  const [detail, setDetail] = useState<TicketDetails | null>(null);
  const [docs, setDocs] = useState<TicketDetails | null>(null);
  const [assignment, setAssignment] = useState<Ticket | null>(null);
  const [hierarchy, setHierarchy] = useState<TechnicianHierarchy | null>(null);
  const [supervisor, setSupervisor] = useState('');
  const [technician, setTechnician] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const load = async () => {
    try {
      setTickets(await getTickets({ search: search || undefined }));
    } catch {
      await Swal.fire('تعذر التحميل', 'لم نتمكن من تحميل التذاكر.', 'error');
    }
  };
  useEffect(() => {
    void load();
  }, []);
  const open = async (id: number) => {
    try {
      setDetail(await getTicket(id));
      setNote('');
    } catch {
      await Swal.fire('تعذر الفتح', 'حاول مرة أخرى.', 'error');
    }
  };
  const assign = async (ticket: Ticket) => {
    try {
      const h = await getTicketTechnicians();
      setHierarchy(h);
      setAssignment(ticket);
      setSupervisor('');
      setTechnician('');
    } catch (e: any) {
      await Swal.fire(
        'غير مسموح',
        e?.response?.data?.message || 'هذه العملية متاحة لمدير الدعم الفني فقط.',
        'error',
      );
    }
  };
  const reps = useMemo(
    () => hierarchy?.technicians.filter((t) => String(t.supervisor_id) === supervisor) || [],
    [hierarchy, supervisor],
  );
  const saveAssign = async () => {
    if (!assignment || !supervisor || !technician) return;
    setSaving(true);
    try {
      await assignTicketTechnician(assignment.id, {
        supervisorId: Number(supervisor),
        technicianId: Number(technician),
      });
      setAssignment(null);
      await load();
      await Swal.fire('تم التعيين', 'تم إسناد التذكرة للفني المختار.', 'success');
    } catch (e: any) {
      await Swal.fire(
        'تعذر التعيين',
        e?.response?.data?.message || 'تأكد من اختيار المشرف والفني الصحيحين.',
        'error',
      );
    } finally {
      setSaving(false);
    }
  };
  const receive = async (ticket: Ticket) => {
    setSaving(true);
    try {
      await updateTicket(ticket.id, { status: 'IN_PROGRESS' });
      await load();
      await open(ticket.id);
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
  const addNote = async () => {
    if (!detail || !note.trim()) return;
    setSaving(true);
    try {
      setDetail(
        await addTicketComment(detail.ticket.id, { comment: note.trim(), isInternal: true }),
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
  const action = (t: Ticket) => {
    const a = t.availableActions || [];
    if (a.includes('ASSIGN'))
      return (
        <Button size="sm" onClick={() => void assign(t)}>
          تعيين الفني
        </Button>
      );
    if (a.includes('WORK') && t.status === 'ASSIGNED')
      return (
        <Button size="sm" onClick={() => void receive(t)}>
          استلام التذكرة
        </Button>
      );
    if (a.includes('COMMENT'))
      return (
        <Button size="sm" variant="outline" onClick={() => void open(t.id)}>
          إضافة ملاحظة
        </Button>
      );
    if (a.includes('CLOSE'))
      return (
        <Button size="sm" onClick={() => void open(t.id)}>
          تأكيد الإغلاق
        </Button>
      );
    return <span className="text-muted-foreground">—</span>;
  };
  return (
    <div dir="rtl" className="space-y-5 text-right">
      <div className="flex justify-between">
        <div>
          <h1 className="text-2xl font-bold">متابعة التذاكر</h1>
          <p className="text-sm text-muted-foreground">الإجراءات تظهر حسب دور المستخدم.</p>
        </div>
        <Button onClick={() => nav('/create-ticket')}>إنشاء تذكرة</Button>
      </div>
      <Card>
        <CardContent className="flex gap-3 p-4">
          <Input
            className="max-w-md"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void load()}
            placeholder="بحث برقم التذكرة أو العميل"
          />
          <Button variant="outline" onClick={() => void load()}>
            بحث
          </Button>
        </CardContent>
      </Card>
      <Card className="overflow-hidden">
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full min-w-[850px] text-sm">
            <thead className="bg-muted">
              <tr>
                {['التذكرة', 'العميل', 'العنوان', 'المسند إليه', 'الحالة', 'الإجراء', ''].map(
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
                  <td dir="ltr" className="px-4 py-3">
                    {t.ticket_number}
                  </td>
                  <td className="px-4 py-3">{t.customer_name_ar || t.customer_name_en}</td>
                  <td className="px-4 py-3">{t.subject}</td>
                  <td className="px-4 py-3">{t.assigned_name_ar || t.assigned_name_en || '—'}</td>
                  <td className="px-4 py-3">{t.status}</td>
                  <td className="px-4 py-3">{action(t)}</td>
                  <td className="px-4 py-3">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => void getTicket(t.id).then(setDocs)}
                    >
                      عرض المستندات
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
      {detail && (
        <Card>
          <CardContent className="space-y-3 p-5">
            <h2 className="font-bold">
              {detail.ticket.ticket_number} — {detail.ticket.subject}
            </h2>
            <p>{detail.ticket.description}</p>
            <Label>إضافة ملاحظة</Label>
            <Textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="اكتب ما تم تنفيذه..."
            />
            <Button onClick={() => void addNote()} disabled={saving || !note.trim()}>
              حفظ الملاحظة
            </Button>
          </CardContent>
        </Card>
      )}
      <Dialog open={!!assignment} onOpenChange={(o) => !o && setAssignment(null)}>
        <DialogContent dir="rtl">
          <DialogHeader>
            <DialogTitle>تعيين الفني</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="grid gap-2">
              <Label>المشرف الفني</Label>
              <input
                list="ticket-supervisors"
                className="h-10 rounded border px-3"
                placeholder="ابحث واختر المشرف"
                onChange={(e) => setSupervisor(e.target.value)}
                value={supervisor}
              />
              <datalist id="ticket-supervisors">
                {hierarchy?.supervisors.map((s) => (
                  <option key={s.id} value={s.id}>
                    {name(s)}
                  </option>
                ))}
              </datalist>
            </div>
            <div className="grid gap-2">
              <Label>المندوب الفني</Label>
              <input
                list="ticket-technicians"
                disabled={!supervisor}
                className="h-10 rounded border px-3"
                placeholder="ابحث واختر الفني"
                onChange={(e) => setTechnician(e.target.value)}
                value={technician}
              />
              <datalist id="ticket-technicians">
                {reps.map((t) => (
                  <option key={t.id} value={t.id}>
                    {name(t)}
                  </option>
                ))}
              </datalist>
            </div>
          </div>
          <DialogFooter>
            <Button
              onClick={() => void saveAssign()}
              disabled={saving || !supervisor || !technician}
            >
              تعيين الفني
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={!!docs} onOpenChange={(o) => !o && setDocs(null)}>
        <DialogContent dir="rtl">
          <DialogHeader>
            <DialogTitle>مستندات التذكرة</DialogTitle>
          </DialogHeader>
          {docs?.attachments.length ? (
            docs.attachments.map((a) => (
              <a
                key={a.id}
                className="rounded border p-3"
                href={`http://localhost:3000/${a.file_path}`}
                target="_blank"
                rel="noreferrer"
              >
                {a.file_name}
              </a>
            ))
          ) : (
            <p>لا توجد مستندات.</p>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
