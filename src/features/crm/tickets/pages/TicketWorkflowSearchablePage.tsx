import { useEffect, useMemo, useState } from 'react';
import Swal from 'sweetalert2';
import { Check, ChevronsUpDown } from 'lucide-react';
import { Button } from 'src/components/ui/button';
import { Card, CardContent } from 'src/components/ui/card';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from 'src/components/ui/command';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from 'src/components/ui/dialog';
import { Input } from 'src/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from 'src/components/ui/popover';
import { cn } from 'src/lib/utils';
import './ticket-workflow.css';
import { api } from 'src/shared/api/axios';
import {
  assignTicketTechnician,
  getTicket,
  getTicketTechnicians,
  getTickets,
  returnTicketToTechnicalManager,
  updateTicket,
  resolveTicket,
  type Assignee,
  type TechnicianHierarchy,
  type Ticket,
  type TicketDetails,
} from '../api/ticketWorkflowService';

const userName = (u: Assignee) => u.name_ar || u.name_en || `#${u.id}`;
const ticketUser = (ticket: Ticket, prefix: 'opened' | 'assigned' | 'resolved' | 'closed') =>
  (ticket[`${prefix}_by_name_ar` as keyof Ticket] as string) ||
  (ticket[`${prefix}_by_name_en` as keyof Ticket] as string) ||
  '—';
const time12 = (value?: string | null) => {
  const match = value && String(value).match(/T(\d{2}):(\d{2})/);
  if (!match) return '—';
  const hour = Number(match[1]);
  return `${String(hour % 12 || 12).padStart(2, '0')}:${match[2]} ${hour >= 12 ? 'PM' : 'AM'}`;
};
const dateOnly = (value?: string | null) => {
  const match = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : '—';
};
const localDate = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const defaultDates = () => {
  const today = new Date();
  return { from: localDate(new Date(today.getFullYear(), today.getMonth(), 1)), to: localDate(today) };
};
const statusLabel: Record<Ticket['status'], string> = {
  NEW: 'مفتوحة',
  OPEN: 'مفتوحة',
  ASSIGNED: 'مسندة',
  IN_PROGRESS: 'قيد التنفيذ',
  WAITING_CUSTOMER: 'بانتظار العميل',
  RESOLVED: 'تم الحل',
  CLOSED: 'مغلقة',
  CANCELLED: 'ملغاة',
};
const statusClass: Record<Ticket['status'], string> = {
  NEW: 'bg-sky-100 text-sky-800 dark:bg-sky-950/50 dark:text-sky-300',
  OPEN: 'bg-sky-100 text-sky-800 dark:bg-sky-950/50 dark:text-sky-300',
  ASSIGNED: 'bg-violet-100 text-violet-800 dark:bg-violet-950/50 dark:text-violet-300',
  IN_PROGRESS: 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300',
  WAITING_CUSTOMER: 'bg-orange-100 text-orange-800 dark:bg-orange-950/50 dark:text-orange-300',
  RESOLVED: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300',
  CLOSED: 'bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200',
  CANCELLED: 'bg-red-100 text-red-800 dark:bg-red-950/50 dark:text-red-300',
};
const ticketTypeLabel: Record<string, string> = {
  SOFTWARE_ISSUE: 'مشكلة في البرنامج',
  DATABASE_ISSUE: 'مشكلة في قاعدة البيانات',
  NETWORK_ISSUE: 'مشكلة في الشبكة',
  REPLICATION_ISSUE: 'مشكلة في مزامنة البيانات',
  HARDWARE_ISSUE: 'مشكلة في الأجهزة',
  INSTALLATION_SUPPORT: 'دعم التركيب والتشغيل',
  GENERAL_SUPPORT: 'دعم عام',
};
const priorityLabel: Record<string, string> = { LOW: 'منخفضة', NORMAL: 'عادية', HIGH: 'مرتفعة', URGENT: 'عاجلة' };
const sourceLabel: Record<string, string> = { CALL_CENTER: 'مركز الاتصال', PHONE: 'مكالمة هاتفية', WHATSAPP: 'واتساب', FACEBOOK: 'فيسبوك', EMAIL: 'بريد إلكتروني', WEBSITE: 'الموقع الإلكتروني', BRANCH: 'الفرع', OTHER: 'أخرى' };
const contractorRole = (value?: string | null) => value === 'OWNER' ? 'مالك' : ['TENANT', 'RENTER', 'LESSEE'].includes(String(value)) ? 'مستأجر' : value || '—';
const attachmentUrl = (path: string) => `${String(api.defaults.baseURL || '').replace(/\/api\/v1\/?$/, '')}/${path.replace(/^\/+/, '')}`;
function SearchPicker({
  value,
  items,
  placeholder,
  onChange,
}: {
  value: number | null;
  items: Assignee[];
  placeholder: string;
  onChange: (id: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const chosen = items.find((x) => x.id === value);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-label={placeholder}
          aria-expanded={open}
          className="w-full justify-between font-normal"
        >
          {chosen ? userName(chosen) : placeholder}
          <ChevronsUpDown className="h-4 w-4 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="ticket-workflow-picker w-[var(--radix-popover-trigger-width)] p-0" dir="rtl">
        <Command>
          <CommandInput placeholder="اكتب للبحث..." />
          <CommandList>
            <CommandEmpty>لا توجد نتائج.</CommandEmpty>
            <CommandGroup>
              {items.map((item) => (
                <CommandItem
                  key={item.id}
                  value={`${userName(item)} ${item.id}`}
                  onSelect={() => {
                    onChange(item.id);
                    setOpen(false);
                  }}
                >
                  <Check
                    className={cn('ml-2 h-4 w-4', value === item.id ? 'opacity-100' : 'opacity-0')}
                  />
                  {userName(item)}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

function FilterPicker({
  value,
  items,
  placeholder,
  searchPlaceholder,
  onChange,
}: {
  value: string;
  items: Array<[string, string]>;
  placeholder: string;
  searchPlaceholder: string;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const selected = items.find(([itemValue]) => itemValue === value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-label={placeholder}
          aria-expanded={open}
          className="h-10 min-w-36 justify-between font-normal"
        >
          <span className="truncate">{selected?.[1] || placeholder}</span>
          <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="ticket-workflow-picker w-[var(--radix-popover-trigger-width)] p-0" dir="rtl" align="start">
        <Command>
          <CommandInput placeholder={searchPlaceholder} />
          <CommandList>
            <CommandEmpty>لا توجد نتائج.</CommandEmpty>
            <CommandGroup>
              {items.map(([itemValue, label]) => (
                <CommandItem
                  key={itemValue}
                  value={`${label} ${itemValue}`}
                  onSelect={() => {
                    onChange(itemValue);
                    setOpen(false);
                  }}
                >
                  <Check className={cn('ml-2 h-4 w-4 shrink-0', value === itemValue ? 'opacity-100' : 'opacity-0')} />
                  <span className="font-medium">{label}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

export default function TicketWorkflowSearchablePage() {
  const [rows, setRows] = useState<Ticket[]>([]);
  const [ticketNumber, setTicketNumber] = useState('');
  const [customerCode, setCustomerCode] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [dateFrom, setDateFrom] = useState(() => defaultDates().from);
  const [dateTo, setDateTo] = useState(() => defaultDates().to);
  const [page, setPage] = useState(1);
  const filteredRows = useMemo(() => rows.filter((row) => {
    const date = String(row.opened_at || '').slice(0, 10);
    const matches = (value: unknown, query: string) => String(value ?? '').toLocaleLowerCase().includes(query.trim().toLocaleLowerCase());
    return (!dateFrom || date >= dateFrom) && (!dateTo || date <= dateTo)
      && matches(row.ticket_number, ticketNumber)
      && matches(row.customer_code, customerCode)
      && (matches(row.customer_name_ar, customerName) || matches(row.customer_name_en, customerName));
  }), [rows, dateFrom, dateTo, ticketNumber, customerCode, customerName]);
  const pageCount = Math.max(1, Math.ceil(filteredRows.length / 5));
  const currentPage = Math.min(page, pageCount);
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [documents, setDocuments] = useState<TicketDetails | null>(null);
  const [data, setData] = useState<TechnicianHierarchy | null>(null);
  const [supervisor, setSupervisor] = useState<number | null>(null);
  const [technician, setTechnician] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [resolutionTicket, setResolutionTicket] = useState<Ticket | null>(null);
  const [resolutionNote, setResolutionNote] = useState('');
  const [resolutionFiles, setResolutionFiles] = useState<File[]>([]);
  const [solutionDocuments, setSolutionDocuments] = useState<TicketDetails | null>(null);
  const load = async () => {
    try {
      setRows(await getTickets({
        status: statusFilter || undefined,
        ticketType: typeFilter || undefined,
        priority: priorityFilter || undefined,
      }));
      setPage(1);
    } catch {
      await Swal.fire('تعذر التحميل', 'حاول مرة أخرى.', 'error');
    }
  };
  useEffect(() => {
    void load();
  }, []);
  const clearFilters = () => {
    setTicketNumber('');
    setCustomerCode('');
    setCustomerName('');
    setStatusFilter('');
    setTypeFilter('');
    setPriorityFilter('');
    const dates = defaultDates();
    setDateFrom(dates.from);
    setDateTo(dates.to);
    setPage(1);
    void getTickets().then(setRows).catch(() => void Swal.fire('تعذر التحميل', 'حاول مرة أخرى.', 'error'));
  };
  const technicians = useMemo(
    () => data?.technicians.filter((t) => t.supervisor_id === supervisor) || [],
    [data, supervisor],
  );
  const assign = async (t: Ticket) => {
    try {
      setData(await getTicketTechnicians());
      setTicket(t);
      setSupervisor(null);
      setTechnician(null);
    } catch (e: any) {
      await Swal.fire(
        'غير مسموح',
        e?.response?.data?.message || 'متاح لمدير الدعم الفني فقط.',
        'error',
      );
    }
  };
  const save = async () => {
    if (!ticket || !supervisor || !technician) return;
    setSaving(true);
    try {
      await assignTicketTechnician(ticket.id, {
        supervisorId: supervisor,
        technicianId: technician,
      });
      setTicket(null);
      await load();
      await Swal.fire('تم التعيين', 'تم إسناد التذكرة للفني.', 'success');
    } catch (e: any) {
      await Swal.fire('تعذر التعيين', e?.response?.data?.message || 'حاول مرة أخرى.', 'error');
    } finally {
      setSaving(false);
    }
  };
  const setStatus = async (
    t: Ticket,
    status: Ticket['status'],
    title: string,
    question: string,
  ) => {
    const confirm = await Swal.fire({
      title,
      text: question,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'تأكيد',
      cancelButtonText: 'إلغاء',
    });
    if (!confirm.isConfirmed) return;
    setSaving(true);
    try {
      await updateTicket(t.id, { status });
      await load();
      await Swal.fire(title, 'تم تسجيل الإجراء ووقته في سجل التذكرة.', 'success');
    } catch (e: any) {
      await Swal.fire('تعذر الحفظ', e?.response?.data?.message || 'حاول مرة أخرى.', 'error');
    } finally {
      setSaving(false);
    }
  };
  const saveResolution = async () => {
    if (!resolutionTicket || !resolutionNote.trim()) return;
    setSaving(true);
    try {
      await resolveTicket(resolutionTicket.id, resolutionNote.trim(), resolutionFiles);
      setResolutionTicket(null);
      await load();
      await Swal.fire('تم حل التذكرة', 'تم تسجيل الحل والمرفقات.', 'success');
    } catch (e: any) {
      await Swal.fire('تعذر الحفظ', e?.response?.data?.message || 'حاول مرة أخرى.', 'error');
    } finally { setSaving(false); }
  };
  const returnToTechnicalManager = async (t: Ticket) => {
    const result = await Swal.fire({
      title: 'إرجاع لمدير الدعم الفني',
      text: 'سيتم فتح التذكرة من جديد وإلغاء تعيين الفني حتى يعيد المدير إسنادها.',
      input: 'textarea',
      inputLabel: 'ملاحظة الإرجاع (اختيارية)',
      inputPlaceholder: 'اكتب ملاحظات العميل أو سبب استمرار المشكلة...',
      inputAttributes: { 'aria-label': 'ملاحظة الإرجاع' },
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'إرجاع التذكرة',
      cancelButtonText: 'إلغاء',
    });
    if (!result.isConfirmed) return;
    setSaving(true);
    try {
      await returnTicketToTechnicalManager(t.id, { note: String(result.value || '').trim() || undefined });
      await load();
      await Swal.fire('تم إرجاع التذكرة', 'أصبحت التذكرة مفتوحة وتنتظر إعادة تعيين فني.', 'success');
    } catch (e: any) {
      await Swal.fire('تعذر إرجاع التذكرة', e?.response?.data?.message || 'حاول مرة أخرى.', 'error');
    } finally {
      setSaving(false);
    }
  };
  const showDocuments = async (id: number) => {
    try {
      setDocuments(await getTicket(id));
    } catch {
      await Swal.fire('تعذر التحميل', 'لم نتمكن من تحميل المستندات.', 'error');
    }
  };
  const action = (t: Ticket) => {
    const a = t.availableActions || [];
    if (a.includes('ASSIGN'))
      return (
        <Button size="sm" className="font-bold" onClick={() => void assign(t)} disabled={saving}>
          تعيين الفني
        </Button>
      );
    if (a.includes('WORK') && t.status === 'ASSIGNED')
      return (
        <Button
          size="sm"
          className="font-bold"
          onClick={() =>
            void setStatus(
              t,
              'IN_PROGRESS',
              'تم استلام التذكرة',
              'هل تريد تسجيل بدء العمل على التذكرة؟',
            )
          }
          disabled={saving}
        >
          استلام التذكرة
        </Button>
      );
    if (a.includes('RESOLVE') && !['RESOLVED', 'CLOSED', 'CANCELLED'].includes(t.status))
      return (
        <Button
          size="sm"
          className="font-bold"
          variant="success"
          onClick={() => { setResolutionNote(''); setResolutionFiles([]); setResolutionTicket(t); }}
          disabled={saving}
        >
          حل التذكرة
        </Button>
      );
    if (t.status === 'RESOLVED' && (a.includes('CLOSE') || a.includes('RETURN_TO_TECH_MANAGER')))
      return (
        <div className="flex flex-nowrap gap-2">
          {a.includes('CLOSE') && <Button size="sm" className="font-bold" onClick={() => void setStatus(t, 'CLOSED', 'تم إغلاق التذكرة', 'هل تم تأكيد الحل مع العميل عبر مركز الاتصال؟')} disabled={saving}>تأكيد وإغلاق</Button>}
          {a.includes('RETURN_TO_TECH_MANAGER') && <Button size="sm" variant="outlinewarning" className="font-bold" onClick={() => void returnToTechnicalManager(t)} disabled={saving}>إرجاع لمدير الدعم</Button>}
        </div>
      );
    return <span className="text-muted-foreground">—</span>;
  };
  const headers = [
    'تاريخ إنشاء التذكرة',
    'رقم التذكرة',
    'كود العميل',
    'اسم العميل',
    'اسم المتعاقد',
    'صفة المتعاقد',
    'رقم محمول المتعاقد',
    'اسم المشكلة',
    'تصنيف التذكرة',
    'وسيلة التواصل',
    'فاتح التذكرة',
    'وقت انشاء التذكرة',
    'الموظف المكلف',
    'مسئول التعيين',
    'تاريخ التعيين',
    'وقت التعيين',
    'تاريخ استلام التذكرة',
    'وقت استلام التذكرة',
    'تم الحل بواسطة',
    'كيفية الحل',
    'تاريخ الحل',
    'وقت الحل',
    'أغلقها',
    'تاريخ الإغلاق',
    'وقت الإغلاق',
    'ملاحظة الإرجاع',
    'حالة التذكرة',
    'الإجراء',
  ];
  return (
    <div dir="rtl" className="ticket-workflow space-y-5 text-right">
      <div className="flex justify-between">
        <h1 className="text-2xl font-bold">متابعة التذاكر</h1>
      </div>
      <Card>
        <CardContent className="ticket-workflow-filters p-4">
          <label className="ticket-workflow-date">من تاريخ الإنشاء <Input type="date" value={dateFrom} onChange={(e) => { setDateFrom(e.target.value); setPage(1); }} /></label>
          <label className="ticket-workflow-date">إلى تاريخ الإنشاء <Input type="date" value={dateTo} onChange={(e) => { setDateTo(e.target.value); setPage(1); }} /></label>
          <Input
            className="min-w-52 flex-1"
            value={ticketNumber}
            onChange={(e) => { setTicketNumber(e.target.value); setPage(1); }}
            aria-label="البحث برقم التذكرة"
            placeholder="البحث برقم التذكرة"
          />
          <Input className="min-w-52 flex-1" value={customerCode} onChange={(e) => { setCustomerCode(e.target.value); setPage(1); }} aria-label="البحث بكود العميل" placeholder="البحث بكود العميل" />
          <Input className="min-w-52 flex-1" value={customerName} onChange={(e) => { setCustomerName(e.target.value); setPage(1); }} aria-label="البحث باسم العميل" placeholder="البحث باسم العميل" />
          <FilterPicker
            value={statusFilter}
            items={Object.entries(statusLabel).filter(([value]) => value !== 'NEW')}
            placeholder="كل الحالات"
            searchPlaceholder="ابحث عن الحالة..."
            onChange={setStatusFilter}
          />
          <FilterPicker
            value={typeFilter}
            items={Object.entries(ticketTypeLabel)}
            placeholder="كل التصنيفات"
            searchPlaceholder="ابحث عن التصنيف..."
            onChange={setTypeFilter}
          />
          <FilterPicker
            value={priorityFilter}
            items={Object.entries(priorityLabel)}
            placeholder="كل الأولويات"
            searchPlaceholder="ابحث عن الأولوية..."
            onChange={setPriorityFilter}
          />
          <Button onClick={() => void load()} className="ticket-workflow-apply">
            تطبيق
          </Button>
          <Button onClick={clearFilters} variant="ghost">مسح الفلاتر</Button>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full min-w-[1800px] text-sm">
            <thead className="bg-muted">
              <tr>
                {headers.map((x) => (
                  <th key={x} className="whitespace-nowrap px-4 py-3 text-right">
                    {x}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredRows.slice((currentPage - 1) * 5, currentPage * 5).map((t) => (
                <tr className="border-t align-top" key={t.id}>
                  <td dir="ltr" className="whitespace-nowrap p-4">{dateOnly(t.opened_at)}</td>
                  <td dir="ltr" className="whitespace-nowrap p-4 font-medium">
                    {t.ticket_number}
                  </td>
                  <td dir="ltr" className="whitespace-nowrap p-4">{t.customer_code ?? '—'}</td>
                  <td className="p-4">{t.customer_name_ar || t.customer_name_en || '—'}</td>
                  <td className="whitespace-nowrap p-4">{t.contractor_name_ar || t.contractor_name_en || '—'}</td>
                  <td className="whitespace-nowrap p-4">{contractorRole(t.contractor_contact_type)}</td>
                  <td dir="ltr" className="whitespace-nowrap p-4">{t.contractor_mobile_phone || '—'}</td>
                  <td className="max-w-56 p-4">{t.subject}</td>
                  <td className="whitespace-nowrap p-4">{ticketTypeLabel[t.ticket_type] || t.ticket_type}</td>
                  <td className="whitespace-nowrap p-4">{sourceLabel[t.source] || t.source || '—'}</td>
                  <td className="whitespace-nowrap p-4">{ticketUser(t, 'opened')}</td>
                  <td dir="ltr" className="whitespace-nowrap p-4">
                    {time12(t.opened_at)}
                  </td>
                  <td className="whitespace-nowrap p-4">
                    {t.assigned_name_ar || t.assigned_name_en || '—'}
                  </td>
                  <td className="whitespace-nowrap p-4">{ticketUser(t, 'assigned')}</td>
                  <td dir="ltr" className="whitespace-nowrap p-4">
                    {dateOnly(t.assigned_at)}
                  </td>
                  <td dir="ltr" className="whitespace-nowrap p-4">
                    {time12(t.assigned_at)}
                  </td>
                  <td dir="ltr" className="whitespace-nowrap p-4">
                    {dateOnly(t.received_at)}
                  </td>
                  <td dir="ltr" className="whitespace-nowrap p-4">
                    {time12(t.received_at)}
                  </td>
                  <td className="whitespace-nowrap p-4">{ticketUser(t, 'resolved')}</td>
                  <td className="min-w-48 max-w-72 whitespace-pre-wrap break-words p-4">{t.resolution_note || '—'}</td>
                  <td dir="ltr" className="whitespace-nowrap p-4">
                    {dateOnly(t.resolved_at)}
                  </td>
                  <td dir="ltr" className="whitespace-nowrap p-4">
                    {time12(t.resolved_at)}
                  </td>
                  <td className="whitespace-nowrap p-4">{ticketUser(t, 'closed')}</td>
                  <td dir="ltr" className="whitespace-nowrap p-4">
                    {dateOnly(t.closed_at)}
                  </td>
                  <td dir="ltr" className="whitespace-nowrap p-4">
                    {time12(t.closed_at)}
                  </td>
                  <td className="max-w-64 whitespace-normal p-4 text-sm text-muted-foreground">
                    {t.return_note || '—'}
                  </td>
                  <td className="whitespace-nowrap p-4">
                    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass[t.status]}`}>
                      {statusLabel[t.status]}
                    </span>
                  </td>
                  <td className="whitespace-nowrap p-4">
                    <div className="flex flex-nowrap items-center gap-2">
                      {action(t)}
                      <Button size="sm" variant="outline" onClick={() => void getTicket(t.id).then(setSolutionDocuments).catch(() => Swal.fire('تعذر التحميل', 'لم نتمكن من تحميل مرفقات الحل.', 'error'))}>
                        مستندات الحل
                      </Button>
                      <Button
                        size="sm"
                        className="bg-violet-600 text-white font-bold shadow-sm hover:bg-violet-700 dark:bg-violet-500 dark:hover:bg-violet-600"
                        onClick={() => void showDocuments(t.id)}
                      >
                        عرض المستندات
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
              {!filteredRows.length && (
                <tr>
                  <td className="p-8 text-center text-muted-foreground" colSpan={headers.length}>
                    لا توجد تذاكر.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          <div className="flex items-center justify-center gap-3 p-4">
            <Button variant="outline" disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)}>السابق</Button>
            <span>صفحة {currentPage} من {pageCount} ({filteredRows.length} تذكرة)</span>
            <Button variant="outline" disabled={currentPage >= pageCount} onClick={() => setPage(currentPage + 1)}>التالي</Button>
          </div>
        </CardContent>
      </Card>
      <Dialog open={!!ticket} onOpenChange={(o) => !o && setTicket(null)}>
        <DialogContent dir="rtl" className="ticket-workflow-dialog">
          <DialogHeader>
            <DialogTitle>تعيين الفني</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4">
            <div>
              <p className="mb-2 text-sm font-medium">المشرف الفني</p>
              <SearchPicker
                value={supervisor}
                items={data?.supervisors || []}
                placeholder="ابحث عن المشرف"
                onChange={(id) => {
                  setSupervisor(id);
                  setTechnician(null);
                }}
              />
            </div>
            <div>
              <p className="mb-2 text-sm font-medium">المندوب الفني</p>
              <SearchPicker
                value={technician}
                items={technicians}
                placeholder={supervisor ? 'ابحث عن الفني' : 'اختر المشرف أولاً'}
                onChange={setTechnician}
              />
            </div>
          </div>
          <DialogFooter>
            <Button disabled={saving || !supervisor || !technician} onClick={() => void save()}>
              تعيين الفني
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={!!resolutionTicket} onOpenChange={(open) => { if (!open && !saving) setResolutionTicket(null); }}>
        <DialogContent dir="rtl" className="ticket-workflow-dialog">
          <DialogHeader><DialogTitle>حل التذكرة {resolutionTicket?.ticket_number}</DialogTitle></DialogHeader>
          <label className="grid gap-2 text-sm font-medium">كيفية حل المشكلة <span className="text-red-600">*</span>
            <textarea className="min-h-28 w-full rounded-md border bg-background p-3" value={resolutionNote} onChange={(e) => setResolutionNote(e.target.value)} placeholder="اكتب الخطوات التي اتبعتها لحل المشكلة" />
          </label>
          <label className="grid gap-2 text-sm font-medium">مرفقات الحل (اختياري)
            <Input type="file" multiple accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => setResolutionFiles(Array.from(e.target.files || []))} />
            <span className="text-muted-foreground">حتى 5 ملفات PDF أو صور، بحد أقصى 5 ميجابايت لكل ملف.</span>
          </label>
          <DialogFooter><Button disabled={saving || !resolutionNote.trim() || resolutionFiles.length > 5 || resolutionFiles.some((file) => file.size > 5 * 1024 * 1024)} onClick={() => void saveResolution()}>تسجيل الحل</Button></DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={!!solutionDocuments} onOpenChange={(open) => !open && setSolutionDocuments(null)}>
        <DialogContent dir="rtl" className="ticket-workflow-dialog max-w-2xl">
          <DialogHeader><DialogTitle>مرفقات حل التذكرة</DialogTitle></DialogHeader>
          {solutionDocuments?.attachments.filter((item) => item.is_resolution).length ? (
            <div className="grid max-h-96 gap-2 overflow-y-auto">{solutionDocuments.attachments.filter((item) => item.is_resolution).map((item) => (
              <a key={item.id} className="rounded border p-3 hover:bg-muted" href={attachmentUrl(item.file_path)} target="_blank" rel="noreferrer"><b>{item.file_name}</b><span className="block text-xs text-muted-foreground">{item.uploaded_by_name_ar || '—'}</span></a>
            ))}</div>
          ) : <p className="text-muted-foreground">لا توجد مرفقات لحل التذكرة.</p>}
        </DialogContent>
      </Dialog>
      <Dialog open={!!documents} onOpenChange={(open) => !open && setDocuments(null)}>
        <DialogContent dir="rtl" className="ticket-workflow-dialog max-w-2xl">
          <DialogHeader>
            <DialogTitle>مستندات وأدلة التذكرة</DialogTitle>
          </DialogHeader>
          {documents?.attachments.length ? (
            <div className="grid gap-2">
              {documents.attachments.map((attachment) => (
                <a
                  key={attachment.id}
                  className="rounded border p-3 transition hover:bg-muted"
                  href={attachmentUrl(attachment.file_path)}
                  target="_blank"
                  rel="noreferrer"
                >
                  <b>{attachment.file_name}</b>
                  <span className="block text-xs text-muted-foreground">
                    {attachment.uploaded_by_name_ar || '—'}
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
