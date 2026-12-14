import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Swal from 'sweetalert2';
import { ClipboardList, Search, Check, ChevronsUpDown, Loader2, RefreshCw, X } from 'lucide-react';
import '../../../roles/pages/roles.css';
import { Button } from 'src/components/ui/button';
import { Input } from 'src/components/ui/input';
import { Label } from 'src/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from 'src/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from 'src/components/ui/command';
import { Textarea } from 'src/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from 'src/components/ui/dialog';
import { useAuth } from 'src/features/auth/hooks/useAuth';
import { cn } from 'src/lib/utils';
import './additional-service-approvals.css';
import {
  approveServiceRequest,
  fetchPendingServiceRequests,
  rejectServiceRequest,
} from '../api/serviceRequestService';

type Item = {
  id: number;
  quantity: number | string;
  unitPrice: number | string;
  totalAmount: number | string;
  serviceNameAr: string;
  serviceNameEn: string;
  serviceType: string;
};
type Request = {
  id: number;
  requestedAt: string;
  notes: string;
  workflowStatus?: string;
  contractId: number;
  contractWorkflowStatus?: string;
  currentSubscriptionAmount?: number | string | null;
  zoneNameAr: string;
  zoneNameEn: string;
  customerCode: string;
  customerNameAr: string;
  customerNameEn: string;
  requesterNameAr: string;
  requesterNameEn: string;
  newSubscriptionAmount?: number | string | null;
  items: Item[];
};
type SearchOption = { value: string; label: string };
const errorMessage = (error: any) =>
  error?.response?.data?.error?.message ||
  error?.response?.data?.message ||
  'تعذر إتمام العملية. حاول مرة أخرى.';
const currentMonthRange = () => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  const value = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return { start: `${value.year}-${value.month}-01`, end: `${value.year}-${value.month}-${value.day}` };
};
const formatDate = (value: string) =>
  value ? new Intl.DateTimeFormat('en-GB').format(new Date(value)) : '—';
const safeAmount = (value: unknown) => {
  const amount = Number(value);
  return Number.isFinite(amount) ? amount : 0;
};
const formatAmount = (value: unknown) => safeAmount(value).toLocaleString('ar-EG');
const requestTotal = (request: Request) =>
  request.items.reduce((sum, item) => sum + safeAmount(item.totalAmount), 0);
const newMonthly = (request: Request) =>
  safeAmount(request.currentSubscriptionAmount) + safeAmount(request.newSubscriptionAmount);
const workflowStatusLabel = (status?: string) =>
  ({ PENDING: 'قيد المراجعة', APPROVED: 'تم الاعتماد', REJECTED: 'مرفوض' })[
    String(status || '').toUpperCase()
  ] ||
  status ||
  '—';
const contractWorkflowStatusLabel = (status?: string) =>
  ({
    UNDER_CHECKING: 'تحت مراجعة خدمة العملاء',
    PENDING: 'بانتظار موافقة العقد',
    UNDER_INSTALLATION: 'تم موافقة العقد',
    INSTALLED: 'تم التركيب',
    ACTIVATED: 'مفعّل',
    DELIVERED: 'تم التسليم',
    SUSPENDED: 'موقوف',
    REJECTED: 'العقد مرفوض',
  })[String(status || '').toUpperCase()] || status || '—';
const canReviewServiceRequest = (contractWorkflowStatus?: string) =>
  ['UNDER_INSTALLATION', 'INSTALLED', 'ACTIVATED', 'DELIVERED'].includes(
    String(contractWorkflowStatus || '').toUpperCase(),
  );

function SearchableFilterSelect({
  value,
  onValueChange,
  options,
  placeholder,
}: {
  value: string;
  onValueChange: (value: string) => void;
  options: SearchOption[];
  placeholder: string;
}) {
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value);

  return <Popover open={open} onOpenChange={setOpen}><PopoverTrigger asChild><Button type="button" variant="outline" role="combobox" aria-label={placeholder} aria-expanded={open} className={cn('relative h-10 w-full justify-start bg-background py-0 pl-10 pr-3 text-right font-normal', !selected && 'text-muted-foreground')}><span className="truncate">{selected?.label || placeholder}</span><ChevronsUpDown className="absolute left-3 h-4 w-4 text-muted-foreground" /></Button></PopoverTrigger><PopoverContent dir="rtl" align="start" className="approval-picker w-[var(--radix-popover-trigger-width)] p-0"><Command><CommandInput placeholder="ابحث في الخيارات..." /><CommandList><CommandEmpty>لا توجد نتائج مطابقة</CommandEmpty><CommandGroup>{options.map((option) => <CommandItem key={option.value} value={`${option.label} ${option.value}`} onSelect={() => { onValueChange(option.value); setOpen(false); }}><Check className={cn('ml-2 h-4 w-4', value === option.value ? 'opacity-100' : 'opacity-0')} /><span className="min-w-0 flex-1 truncate">{option.label}</span></CommandItem>)}</CommandGroup></CommandList></Command></PopoverContent></Popover>;
}

export default function AdditionalServiceApprovalsPage() {
  const { hasPermission } = useAuth();
  const canWrite = hasPermission('/additional-service-requests', 'READ');
  const [requests, setRequests] = useState<Request[]>([]);
  const [availability, setAvailability] = useState('all');
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [selected, setSelected] = useState<Request | null>(null);
  const [mode, setMode] = useState<'approve' | 'reject' | null>(null);
  const [decisionError, setDecisionError] = useState('');
  const completed = useRef<'approve' | 'reject' | null>(null);

  const showDecisionResult = (event: Event) => {
    const decision = completed.current;
    if (!decision) return;
    completed.current = null;
    event.preventDefault();
    void Swal.fire({
      icon: 'success',
      title: decision === 'approve' ? 'تمت الموافقة وإصدار الفاتورة' : 'تم رفض الطلب',
      text: decision === 'approve'
        ? 'لم يتم إنشاء تحصيل. ستكون الفاتورة جاهزة للتحصيل لاحقًا. وإذا كانت الخدمات المعتمدة تؤثر في الاشتراك الشهري، فسيتم تحديث اشتراك العقد تلقائيًا.'
        : undefined,
      confirmButtonText: 'موافق',
    });
  };
  const [managerNotes, setManagerNotes] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [contractSearch, setContractSearch] = useState('');
  const [zoneFilter, setZoneFilter] = useState('ALL');
  const [itemTypeFilter, setItemTypeFilter] = useState<'ALL' | 'ADDITIONAL_SERVICE' | 'HARDWARE'>(
    'ALL',
  );
  const [initialDateRange] = useState(currentMonthRange);
  const [startDate, setStartDate] = useState(initialDateRange.start);
  const [endDate, setEndDate] = useState(initialDateRange.end);
  const load = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError('');
      const response = await fetchPendingServiceRequests();
      setRequests(response.data || []);
    } catch (error) {
      setLoadError(errorMessage(error));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  const zoneOptions = useMemo(
    () =>
      Array.from(
        new Map(
          requests.map((request) => [
            String(request.zoneNameAr || request.zoneNameEn || ''),
            request.zoneNameAr || request.zoneNameEn,
          ]),
        ).entries(),
      ),
    [requests],
  );
  const filteredRequests = useMemo(() => {
    const search = contractSearch.trim().toLocaleLowerCase();
    return requests.filter((request) => {
      const matchesSearch = !search || [
        request.contractId, request.id, request.customerCode, request.customerNameAr, request.customerNameEn,
      ].some(value => String(value ?? '').toLocaleLowerCase().includes(search));
      const zoneName = String(request.zoneNameAr || request.zoneNameEn || '');
      const matchesZone = zoneFilter === 'ALL' || zoneName === zoneFilter;
      const matchesType =
        itemTypeFilter === 'ALL' ||
        request.items.some((item) => item.serviceType === itemTypeFilter);
      const requestDate = String(request.requestedAt || '').slice(0, 10);
      const matchesStart = !startDate || requestDate >= startDate;
      const matchesEnd = !endDate || requestDate <= endDate;
      return matchesSearch && matchesZone && matchesType && matchesStart && matchesEnd;
    });
  }, [contractSearch, endDate, itemTypeFilter, requests, startDate, zoneFilter]);
  const clearFilters = () => {
    setAvailability('all');
    setContractSearch('');
    setZoneFilter('ALL');
    setItemTypeFilter('ALL');
    const range = currentMonthRange();
    setStartDate(range.start);
    setEndDate(range.end);
  };
  const openDecision = (request: Request, nextMode: 'approve' | 'reject') => {
    if (!canReviewServiceRequest(request.contractWorkflowStatus)) return;
    setDecisionError('');
    setSelected(request);
    setMode(nextMode);
    setManagerNotes('');
    setRejectionReason('');
  };
  const decide = async () => {
    if (!selected || !mode || saving) return;
    if (mode === 'reject' && !rejectionReason.trim()) {
      setDecisionError('اكتب سبب الرفض قبل الحفظ.');
      return;
    }
    try {
      setDecisionError('');
      setSaving(true);
      if (mode === 'approve') await approveServiceRequest(selected.id, managerNotes.trim());
      else await rejectServiceRequest(selected.id, rejectionReason.trim(), managerNotes.trim());
      completed.current = mode;
      setSelected(null);
      setMode(null);
      await load();
    } catch (error) {
      setDecisionError(errorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const reviewable = filteredRequests.filter(request => canReviewServiceRequest(request.contractWorkflowStatus));
  const tabs = [
    { key: 'all', label: 'الكل', count: filteredRequests.length },
    { key: 'ready', label: 'جاهز للمراجعة', count: reviewable.length },
    { key: 'blocked', label: 'غير متاح للمراجعة', count: filteredRequests.length - reviewable.length },
  ];
  const visible = filteredRequests.filter(request =>
    availability === 'all' || canReviewServiceRequest(request.contractWorkflowStatus) === (availability === 'ready'),
  );

  return (
    <main className="roles-view approvals" dir="rtl">
      <header className="roles-intro">
        <div>
          <h1>اعتمادات الخدمات الإضافية</h1>
          <p>راجع بنود الطلب قبل الاعتماد. الموافقة تُصدر فاتورة، والتحصيل يتم لاحقًا.</p>
        </div>
        <Button variant="outline" className="gap-2 rounded-xl" onClick={() => void load()} disabled={loading}>
          <RefreshCw size={16} className={loading ? 'animate-spin' : ''} /> تحديث
        </Button>
      </header>
      <section className="roles-panel" aria-label="طلبات الخدمات">
        <div className="additional-service-filters">
          <div className="space-y-2">
            <Label htmlFor="contract-search">البحث</Label>
            <div className="relative">
              <Search size={17} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input id="contract-search" type="search" value={contractSearch}
                onChange={event => setContractSearch(event.target.value)}
                placeholder="العميل، الكود، رقم الطلب أو العقد" />
            </div>
          </div>
          <div className="space-y-2">
            <Label>الفرع</Label>
            <SearchableFilterSelect value={zoneFilter} onValueChange={setZoneFilter} placeholder="كل الفروع" options={[{ value: 'ALL', label: 'كل الفروع' }, ...zoneOptions.map(([value, label]) => ({ value, label }))]} />
          </div>
          <div className="space-y-2">
            <Label>نوع البند</Label>
            <SearchableFilterSelect value={itemTypeFilter} onValueChange={(value) => setItemTypeFilter(value as typeof itemTypeFilter)} placeholder="كل البنود" options={[{ value: 'ALL', label: 'كل البنود' }, { value: 'ADDITIONAL_SERVICE', label: 'خدمات إضافية' }, { value: 'HARDWARE', label: 'أجهزة' }]} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="request-start-date">من تاريخ</Label>
            <Input
              id="request-start-date"
              type="date"
              value={startDate}
              onChange={(event) => setStartDate(event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="request-end-date">إلى تاريخ</Label>
            <Input
              id="request-end-date"
              type="date"
              value={endDate}
              onChange={(event) => setEndDate(event.target.value)}
            />
          </div>
          <Button type="button" variant="outline" className="additional-service-filters__clear" onClick={clearFilters}>
            إعادة ضبط
          </Button>
        </div>
        <div className="roles-tools">
          <div className="roles-tabs" role="group" aria-label="إمكانية المراجعة">
            {tabs.map(tab => (
              <button key={tab.key} aria-pressed={availability === tab.key} onClick={() => setAvailability(tab.key)}>
                {tab.label}<span>{tab.count}</span>
              </button>
            ))}
          </div>
          <span className="approval-count" aria-live="polite">عرض {visible.length} من {requests.length}</span>
        </div>
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="جدول الطلبات">
          <table className="roles-table approval-table">
            <thead>
              <tr>
                {['رقم الطلب', 'كود العميل', 'اسم العميل', 'حالة العقد', 'الفرع', 'بنود الطلب',
                  'الإجمالي', 'الاشتراك الشهري الجديد', 'مقدم الطلب', 'تاريخ الطلب', 'حالة الطلب', 'الإجراءات',
                ].map(title => <th scope="col" key={title}>{title}</th>)}
              </tr>
            </thead>
            <tbody>
              {loading || loadError || !visible.length ? (
                <tr>
                  <td colSpan={12}>
                    {loading ? (
                      <div className="roles-empty" role="status"><Loader2 className="animate-spin" />جارٍ تحميل الطلبات…</div>
                    ) : loadError ? (
                      <div className="roles-empty" role="alert">
                        <strong>تعذر تحميل الطلبات</strong>
                        <span dir="auto">{loadError}</span>
                        <button onClick={() => void load()}>إعادة المحاولة</button>
                      </div>
                    ) : (
                      <div className="roles-empty" role="status">
                        <ClipboardList size={30} />
                        <strong>{requests.length ? 'لا توجد طلبات مطابقة' : 'لا توجد طلبات معلّقة'}</strong>
                        {requests.length > 0 && (
                          <button onClick={() => { clearFilters(); setStartDate(''); setEndDate(''); }}>عرض كل الطلبات</button>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              ) : visible.map(request => {
                const canReview = canReviewServiceRequest(request.contractWorkflowStatus);
                return (
                  <tr key={request.id}>
                    <td><strong>#{request.id}</strong></td>
                    <td>{request.customerCode || '—'}</td>
                    <td>
                      <strong>{request.customerNameAr || request.customerNameEn || '—'}</strong>
                      {request.customerNameAr && request.customerNameEn && <small dir="auto">{request.customerNameEn}</small>}
                    </td>
                    <td>{contractWorkflowStatusLabel(request.contractWorkflowStatus)}</td>
                    <td>{request.zoneNameAr || request.zoneNameEn || '—'}</td>
                    <td>
                      <div className="approval-items">
                        {request.items.map(item => (
                          <div key={item.id}>
                            <span>{item.serviceType === 'HARDWARE' ? 'جهاز' : 'خدمة'}</span>
                            {item.serviceNameAr || item.serviceNameEn}
                            <bdi>× {safeAmount(item.quantity)}</bdi>
                          </div>
                        ))}
                        {request.notes && <details><summary>ملاحظات الطلب</summary><p>{request.notes}</p></details>}
                      </div>
                    </td>
                    <td><strong>{formatAmount(requestTotal(request))} ج.م</strong></td>
                    <td className="approval-monthly">{formatAmount(newMonthly(request))} ج.م/شهر</td>
                    <td>{request.requesterNameAr || request.requesterNameEn || '—'}</td>
                    <td><bdi>{formatDate(request.requestedAt)}</bdi></td>
                    <td><span className="approval-status">{workflowStatusLabel(request.workflowStatus || 'PENDING')}</span></td>
                    <td>
                      {canWrite && (
                        <div className="approval-actions">
                          {canReview ? (
                            <>
                              <Button size="sm" onClick={() => openDecision(request, 'approve')}><Check size={16} /> موافقة</Button>
                              <Button size="sm" variant="outline" onClick={() => openDecision(request, 'reject')}><X size={16} /> رفض</Button>
                            </>
                          ) : <span>حالة العقد لا تسمح بالمراجعة</span>}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <Dialog
        open={Boolean(selected && mode)}
        onOpenChange={(open) => {
          if (!open && !saving) {
            setSelected(null);
            setMode(null);
          }
        }}
      >
        <DialogContent dir="rtl" onCloseAutoFocus={showDecisionResult} className="roles-editor approval-dialog max-h-[92dvh] w-[96vw] overflow-y-auto sm:max-w-lg">
          <DialogHeader className="pl-8 text-right">
            <DialogTitle>
              {mode === 'approve' ? 'الموافقة على الطلب' : 'رفض الطلب'} #{selected?.id}
            </DialogTitle>
            <DialogDescription>
              {mode === 'approve'
                ? 'سيتم إنشاء فاتورة بالخدمات المعتمدة. لا يتم إنشاء تحصيل. وإذا تغيّر الاشتراك الشهري بسبب الخدمات المعتمدة، فسيتم تحديث اشتراك العقد تلقائيًا.'
                : 'سيظهر سبب الرفض ضمن سجل الطلب.'}
            </DialogDescription>
          </DialogHeader>
          {selected && (
            <div>
              <strong>{selected.customerNameAr || selected.customerNameEn} · عقد #{selected.contractId}</strong>
              <dl className="approval-cost">
                <div><dt>إجمالي البنود</dt><dd>{formatAmount(requestTotal(selected))} ج.م</dd></div>
                <div><dt>الاشتراك الشهري الجديد</dt><dd>{formatAmount(newMonthly(selected))} ج.م</dd></div>
              </dl>
            </div>
          )}
          <div className="space-y-4">
            {mode === 'reject' && (
              <div className="space-y-2">
                <Label htmlFor="reject-reason">سبب الرفض *</Label>
                <Textarea
                  id="reject-reason" required placeholder="اكتب سبب رفض الطلب" value={rejectionReason}
                  onChange={(event) => setRejectionReason(event.target.value)}
                  maxLength={1000}
                />
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="manager-notes">ملاحظات مدير العمليات</Label>
              <Textarea
                id="manager-notes" placeholder="ملاحظات اختيارية" value={managerNotes}
                onChange={(event) => setManagerNotes(event.target.value)}
                maxLength={1000}
              />
            </div>
          </div>
          {decisionError && <p role="alert" className="text-sm"><span className="text-destructive">{decisionError}</span></p>}
          <DialogFooter className="approval-footer">
            <Button
              variant="outline"
              onClick={() => {
                setSelected(null);
                setMode(null);
              }}
              disabled={saving}
            >
              إلغاء
            </Button>
            <Button
              variant={mode === 'reject' ? 'destructive' : 'default'}
              onClick={() => void decide()}
              disabled={saving}
            >
              {saving && <Loader2 className="me-2 h-4 w-4 animate-spin" />}
              {mode === 'approve' ? 'اعتماد وإصدار فاتورة' : 'تأكيد الرفض'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  );
}
