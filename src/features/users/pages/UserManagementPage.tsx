import { useEffect, useMemo, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import Swal from 'sweetalert2';
import toast from 'react-hot-toast';
import { Check, ChevronsUpDown, Eye, EyeOff, Pencil, Plus, Power, Search, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import '../../roles/pages/roles.css';
import './users.css';
import { Button } from 'src/components/ui/button';
import { Checkbox } from 'src/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from 'src/components/ui/dialog';
import { Input } from 'src/components/ui/input';
import { Label } from 'src/components/ui/label';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from 'src/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from 'src/components/ui/popover';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from 'src/components/ui/select';
import { useAuth } from 'src/features/auth/hooks/useAuth';
import { fetchRolesWithoutAuth } from 'src/features/roles/api/roleService';
import { createUser, fetchUserList, fetchUsers, setUserStatus, updateUser } from '../api/userService';

type Role = { id: number; name_en: string; name_ar: string; code?: string };
type User = {
  id: number;
  username: string;
  name_en: string;
  name_ar: string;
  is_enabled: boolean;
  manager_user_id?: number | null;
  manager_username?: string | null;
  manager_name_en?: string | null;
  manager_name_ar?: string | null;
  roles: Role[];
};

type UserFormValues = {
  userName: string;
  nameEn: string;
  nameAr: string;
  roles: number[];
  managerUserId: string;
  password: string;
  confirmPassword: string;
};

const emptyValues: UserFormValues = {
  userName: '',
  nameEn: '',
  nameAr: '',
  roles: [],
  managerUserId: '',
  password: '',
  confirmPassword: '',
};

const pageSizeOptions = [10, 25, 50];

const isValidPassword = (value: string) => /^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(value);

export default function UserManagementPage() {
  const { i18n } = useTranslation();
  const { user: currentUser, hasPermission } = useAuth();
  const isArabic = i18n.language.startsWith('ar');
  const canCreate = hasPermission('/users', 'READ');
  const canEdit = hasPermission('/users', 'READ');

  const [users, setUsers] = useState<User[]>([]);
  const [managerUsers, setManagerUsers] = useState<User[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [roleSearch, setRoleSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [roleId, setRoleId] = useState('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [managerPickerOpen, setManagerPickerOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [changePassword, setChangePassword] = useState(false);
  const [showPasswords, setShowPasswords] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<UserFormValues>({
    defaultValues: emptyValues,
  });
  const selectedRoleIds = watch('roles') || [];
  const selectedManagerUserId = watch('managerUserId') || '';

  const requestId = useRef(0);
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const loadUsers = async () => {
    const id = ++requestId.current;
    try {
      setIsLoading(true);
      const response = await fetchUsers({
        search: debouncedSearch.trim() || undefined,
        status: status === 'all' ? undefined : status,
        roleId: roleId === 'all' ? undefined : Number(roleId),
      });
      if (id !== requestId.current) return;
      setUsers(response.data || []);
      setPage(1);
    } catch (error) {
      if (id !== requestId.current) return;
      console.error(error);
      toast.error('تعذر تحميل المستخدمين. تحقق من الاتصال ثم أعد المحاولة.');
    } finally {
      if (id === requestId.current) setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadUsers();
  }, [status, roleId, debouncedSearch]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const loadManagerUsers = async () => {
    try {
      const response = await fetchUserList();
      setManagerUsers(response.data || []);
    } catch (error) {
      console.error(error);
    }
  };

  useEffect(() => {
    void loadManagerUsers();
  }, []);

  useEffect(() => {
    const loadRoles = async () => {
      try {
        const response = await fetchRolesWithoutAuth();
        setRoles(response.data || []);
      } catch (error) {
        console.error(error);
      }
    };
    void loadRoles();
  }, []);

  const dialogTitle = editingUser ? 'تعديل المستخدم' : 'إضافة مستخدم';
  const passwordRequired = !editingUser || changePassword;

  const openCreate = () => {
    setEditingUser(null);
    setChangePassword(true);
    setShowPasswords(false);
    reset(emptyValues);
    setRoleSearch('');
    setDialogOpen(true);
  };

  const openEdit = (account: User) => {
    setEditingUser(account);
    setChangePassword(false);
    setShowPasswords(false);
    reset({
      userName: account.username,
      nameEn: account.name_en || '',
      nameAr: account.name_ar || '',
      roles: (account.roles || []).map((role) => Number(role.id)),
      managerUserId: account.manager_user_id ? String(account.manager_user_id) : '',
      password: '',
      confirmPassword: '',
    });
    setRoleSearch('');
    setDialogOpen(true);
  };

  const toggleRole = (id: number, checked: boolean) => {
    const current = selectedRoleIds.map(Number);
    setValue(
      'roles',
      checked ? [...new Set([...current, id])] : current.filter((roleId) => roleId !== id),
      {
        shouldValidate: true,
        shouldDirty: true,
      },
    );
  };

  const saveUser = async (values: UserFormValues) => {
    const normalized = {
      userName: values.userName.trim(),
      nameEn: values.nameEn.trim(),
      nameAr: values.nameAr.trim(),
      roles: values.roles.map(Number),
      managerUserId: values.managerUserId ? Number(values.managerUserId) : null,
    };

    if (
      !normalized.userName ||
      !normalized.nameEn ||
      !normalized.nameAr ||
      !normalized.roles.length
    ) {
      toast.error('بيانات ناقصة: أدخل اسم المستخدم والاسمين والدور واحدًا على الأقل.');
      return;
    }
    if (passwordRequired && !isValidPassword(values.password)) {
      toast.error('كلمة المرور غير صالحة: يجب أن تتكون من 8 أحرف على الأقل وتحتوي حرفًا ورقمًا.');
      return;
    }
    if (passwordRequired && values.password !== values.confirmPassword) {
      toast.error('كلمتا المرور غير متطابقتين.');
      return;
    }

    try {
      setIsSaving(true);
      const payload = passwordRequired ? { ...normalized, password: values.password } : normalized;
      if (editingUser) {
        await updateUser(editingUser.id, payload);
      } else {
        await createUser(payload);
      }
      setDialogOpen(false);
      toast.success(editingUser ? 'تم تحديث المستخدم.' : 'تم إنشاء المستخدم.');
      await loadUsers();
      await loadManagerUsers();
    } catch (error: any) {
      const message = error?.response?.data?.error?.message || error?.response?.data?.message;
      toast.error(`تعذر حفظ المستخدم: ${message || 'حاول مرة أخرى.'}`);
    } finally {
      setIsSaving(false);
    }
  };

  const changeStatus = async (account: User) => {
    const enable = !account.is_enabled;
    const confirmation = await Swal.fire({
      icon: 'question',
      title: enable ? 'تفعيل المستخدم؟' : 'تعطيل المستخدم؟',
      text: enable
        ? 'سيتمكن المستخدم من تسجيل الدخول فورًا.'
        : 'سيتم إيقاف تسجيل الدخول واستخدام الجلسات الحالية لهذا المستخدم.',
      showCancelButton: true,
      confirmButtonText: enable ? 'تفعيل' : 'تعطيل',
      cancelButtonText: 'إلغاء',
      confirmButtonColor: enable ? '#16a34a' : '#dc2626',
    });
    if (!confirmation.isConfirmed) return;

    try {
      await setUserStatus(account.id, enable);
      await loadUsers();
      toast.success(enable ? 'تم تفعيل المستخدم.' : 'تم تعطيل المستخدم.');
    } catch (error: any) {
      const message =
        error?.response?.data?.error?.message ||
        error?.response?.data?.message ||
        'حاول مرة أخرى.';
      toast.error(`تعذر تغيير حالة المستخدم: ${message}`);
    }
  };

  const roleOptions = useMemo(
    () =>
      roles.map((role) => ({
        ...role,
        label: isArabic ? role.name_ar : role.name_en,
      })),
    [roles, isArabic],
  );
  const managerOptions = useMemo(
    () => managerUsers
      .filter((account) => account.is_enabled && account.id !== editingUser?.id)
      .sort((first, second) =>
        (isArabic ? first.name_ar : first.name_en).localeCompare(isArabic ? second.name_ar : second.name_en),
      ),
    [editingUser?.id, isArabic, managerUsers],
  );
  const selectedManager = managerUsers.find(
    (account) => String(account.id) === String(selectedManagerUserId),
  );
  const totalPages = Math.max(1, Math.ceil(users.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paginatedUsers = useMemo(
    () => users.slice((currentPage - 1) * pageSize, currentPage * pageSize),
    [currentPage, pageSize, users],
  );
  const firstVisibleUser = users.length ? (currentPage - 1) * pageSize + 1 : 0;
  const lastVisibleUser = Math.min(currentPage * pageSize, users.length);

  const resetFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setRoleId('all');
    setStatus('all');
  };
  const filteredRoles = roleOptions.filter(role =>
    [role.name_ar, role.name_en, role.code].some(text => text?.toLowerCase().includes(roleSearch.trim().toLowerCase())),
  );

  return (
    <div dir="rtl" className="roles-view users-view">
      <header className="roles-intro">
        <div>
          <h1>إدارة المستخدمين</h1>
          <p>إدارة حسابات المستخدمين وتعيين الأدوار والمدير المباشر.</p>
        </div>
        {canCreate && (
          <Button className="gap-2 rounded-xl" onClick={openCreate}>
            <Plus size={18} /> إضافة مستخدم
          </Button>
        )}
      </header>
      <section className="roles-panel">
        <div className="roles-tools">
          <div className="roles-tabs" role="group" aria-label="حالة الحساب">
            {[['all', 'الكل'], ['enabled', 'مفعّل'], ['disabled', 'معطّل']].map(([key, label]) => (
              <button key={key} aria-pressed={status === key} onClick={() => setStatus(key)}>
                {label}
              </button>
            ))}
          </div>
          <div className="users-filters">
            <Select dir="rtl" value={roleId} onValueChange={setRoleId}>
              <SelectTrigger className="h-10 w-48 rounded-xl" aria-label="تصفية حسب الدور">
                <SelectValue placeholder="كل الأدوار" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">كل الأدوار</SelectItem>
                {roleOptions.map(role => (
                  <SelectItem key={role.id} value={String(role.id)}>{role.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="roles-search">
              <Search size={17} />
              <input value={search} aria-label="بحث عن مستخدم" placeholder="بحث بالاسم أو اسم المستخدم"
                onChange={event => setSearch(event.target.value)} />
              {search && <button aria-label="مسح البحث" onClick={() => setSearch('')}><X size={16} /></button>}
            </div>
            {(roleId !== 'all' || status !== 'all' || search) && (
              <button className="users-reset" onClick={resetFilters}>مسح الفلاتر</button>
            )}
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="roles-table">
            <thead>
              <tr>
                <th>الاسم</th><th>اسم المستخدم</th><th>المدير المباشر</th>
                <th>الأدوار</th><th>الحالة</th>{canEdit && <th>الإجراءات</th>}
              </tr>
            </thead>
            <tbody>
              {isLoading || !users.length ? (
                <tr><td colSpan={canEdit ? 6 : 5}>
                  <div className="roles-empty" role="status">
                    {isLoading ? 'جارٍ تحميل المستخدمين…' : 'لا يوجد مستخدمون مطابقون'}
                    {!isLoading && (search || status !== 'all' || roleId !== 'all') && (
                      <button onClick={resetFilters}>عرض كل المستخدمين</button>
                    )}
                  </div>
                </td></tr>
              ) : paginatedUsers.map(account => {
                const name = (isArabic ? account.name_ar : account.name_en) || account.username;
                const isSelf = Number(account.id) === Number(currentUser?.id);
                const action = account.is_enabled ? 'تعطيل' : 'تفعيل';
                return (
                  <tr key={account.id}>
                    <td>
                      <div className="roles-name">
                        <span className="system" aria-hidden="true">{name.trim().slice(0, 1).toUpperCase()}</span>
                        <div>
                          <strong dir="auto">{name}</strong>
                          <small dir="auto">{isArabic ? account.name_en : account.name_ar}</small>
                        </div>
                      </div>
                    </td>
                    <td><code dir="ltr">{account.username}</code></td>
                    <td>
                      {account.manager_user_id ? (
                        <div className="users-manager">
                          {isArabic ? account.manager_name_ar : account.manager_name_en}
                          <small dir="ltr">#{account.manager_user_id} · {account.manager_username}</small>
                        </div>
                      ) : '—'}
                    </td>
                    <td>
                      <div className="users-badges">
                        {account.roles?.length ? account.roles.map(role => (
                          <span className="roles-tag system" key={role.id}>
                            {isArabic ? role.name_ar : role.name_en}
                          </span>
                        )) : '—'}
                      </div>
                    </td>
                    <td>
                      <span className={'roles-tag users-status ' + (account.is_enabled ? 'custom' : 'off')}>
                        {account.is_enabled ? 'مفعّل' : 'معطّل'}
                      </span>
                    </td>
                    {canEdit && (
                      <td>
                        <div className="roles-actions">
                          <button aria-label={'تعديل ' + name} onClick={() => openEdit(account)}>
                            <Pencil size={15} /> تعديل
                          </button>
                          <button className={account.is_enabled ? 'remove' : 'enable'} disabled={isSelf}
                            title={isSelf ? 'لا يمكنك تعطيل حسابك' : action}
                            aria-label={action + ' ' + name} onClick={() => void changeStatus(account)}>
                            <Power size={15} /> {action}
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!isLoading && users.length > 0 && (
          <div className="flex flex-col gap-3 border-t bg-muted/20 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
            <span className="text-muted-foreground">
              عرض {firstVisibleUser.toLocaleString('ar-EG')}–{lastVisibleUser.toLocaleString('ar-EG')} من{' '}
              {users.length.toLocaleString('ar-EG')} مستخدم
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-muted-foreground">عدد الصفوف:</span>
              <Select
                value={String(pageSize)}
                onValueChange={(value) => {
                  setPageSize(Number(value));
                  setPage(1);
                }}
              >
                <SelectTrigger className="h-8 w-20">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {pageSizeOptions.map((option) => (
                    <SelectItem key={option} value={String(option)}>{option}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                disabled={currentPage <= 1}
              >
                السابق
              </Button>
              <span className="min-w-24 text-center text-xs text-muted-foreground">
                صفحة {currentPage.toLocaleString('ar-EG')} من {totalPages.toLocaleString('ar-EG')}
              </span>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                disabled={currentPage >= totalPages}
              >
                التالي
              </Button>
            </div>
          </div>
        )}
      </section>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent
          dir="rtl"
          className="roles-editor users-editor flex max-h-[92dvh] w-[96vw] flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl"
        >
          <DialogHeader className="border-b px-6 py-5 pl-14 text-right">
            <DialogTitle>{dialogTitle}</DialogTitle>
            <DialogDescription>
              {editingUser
                ? 'عدّل بيانات الحساب والأدوار أو عيّن كلمة مرور جديدة.'
                : 'أنشئ حسابًا مستقلاً ثم عيّن الأدوار التي تحدد وصوله.'}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit(saveUser)} className="flex min-h-0 flex-col">
            <div className="users-fields grid min-h-0 gap-5 overflow-y-auto p-5 md:grid-cols-2">
            <div>
              <Label htmlFor="nameAr">الاسم بالعربية</Label>
              <Input id="nameAr" dir="rtl" placeholder="أحمد محمد" aria-invalid={!!errors.nameAr} className="mt-2" {...register('nameAr', { required: true })} />
              {errors.nameAr && (
                <p className="mt-1 text-xs text-destructive">الاسم بالعربية مطلوب.</p>
              )}
            </div>
            <div>
              <Label htmlFor="nameEn">الاسم بالإنجليزية</Label>
              <Input id="nameEn" dir="ltr" placeholder="Ahmed Mohamed" aria-invalid={!!errors.nameEn} className="mt-2" {...register('nameEn', { required: true })} />
              {errors.nameEn && (
                <p className="mt-1 text-xs text-destructive">الاسم بالإنجليزية مطلوب.</p>
              )}
            </div>
            <div>
              <Label htmlFor="userName">اسم المستخدم</Label>
              <Input
                id="userName" placeholder="ahmed.mohamed" aria-invalid={!!errors.userName}
                dir="ltr"
                className="mt-2"
                {...register('userName', { required: true })}
              />
              {errors.userName && (
                <p className="mt-1 text-xs text-destructive">اسم المستخدم مطلوب.</p>
              )}
            </div>
            <div>
              <Label htmlFor="managerUserId">المدير المباشر <span className="text-xs font-normal text-muted-foreground">(اختياري)</span></Label>
              <Popover open={managerPickerOpen} onOpenChange={setManagerPickerOpen}>
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    id="managerUserId" role="combobox"
                    aria-expanded={managerPickerOpen}
                    className="mt-2 w-full justify-between font-normal"
                  >
                    <span className="truncate">
                      {selectedManager
                        ? `#${selectedManager.id} — ${isArabic ? selectedManager.name_ar : selectedManager.name_en} (${selectedManager.username})`
                        : 'بدون مدير مباشر'}
                    </span>
                    <ChevronsUpDown className="ms-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent dir="rtl" className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
                  <Command>
                    <CommandInput placeholder="ابحث بالرقم أو الاسم أو اسم المستخدم..." />
                    <CommandList>
                      <CommandEmpty>لا يوجد مستخدم مطابق.</CommandEmpty>
                      <CommandGroup>
                        <CommandItem
                          value="بدون مدير مباشر"
                          onSelect={() => {
                            setValue('managerUserId', '', { shouldDirty: true });
                            setManagerPickerOpen(false);
                          }}
                        >
                          <Check className={`ms-2 h-4 w-4 ${selectedManagerUserId ? 'opacity-0' : 'opacity-100'}`} />
                          بدون مدير مباشر
                        </CommandItem>
                        {managerOptions.map((account) => (
                          <CommandItem
                            key={account.id}
                            value={`${account.id} ${account.username} ${account.name_ar} ${account.name_en}`}
                            onSelect={() => {
                              setValue('managerUserId', String(account.id), { shouldDirty: true });
                              setManagerPickerOpen(false);
                            }}
                          >
                            <Check
                              className={`ms-2 h-4 w-4 ${String(account.id) === String(selectedManagerUserId) ? 'opacity-100' : 'opacity-0'}`}
                            />
                            #{account.id} — {isArabic ? account.name_ar : account.name_en} ({account.username})
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            </div>
            {editingUser && (
              <div className="md:col-span-2 flex items-center gap-2 rounded-xl border bg-muted/30 p-3">
                <Checkbox
                  id="changePassword"
                  checked={changePassword}
                  onCheckedChange={(checked) => setChangePassword(Boolean(checked))}
                />
                <Label htmlFor="changePassword" className="cursor-pointer">
                  تعيين كلمة مرور جديدة
                </Label>
              </div>
            )}
            {passwordRequired && (
              <>
                <div>
                  <Label htmlFor="password">كلمة المرور</Label>
                  <div className="relative mt-2">
                    <Input
                      id="password" autoComplete="new-password" placeholder="••••••••"
                      type={showPasswords ? 'text' : 'password'}
                      dir="ltr"
                      className="pr-10"
                      {...register('password')}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="absolute right-1 top-1/2 h-8 w-8 -translate-y-1/2"
                      onClick={() => setShowPasswords((current) => !current)}
                      aria-label={showPasswords ? 'إخفاء كلمات المرور' : 'إظهار كلمات المرور'}
                      title={showPasswords ? 'إخفاء كلمات المرور' : 'إظهار كلمات المرور'}
                    >
                      {showPasswords ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </Button>
                  </div>
                </div>
                <div>
                  <Label htmlFor="confirmPassword">تأكيد كلمة المرور</Label>
                  <Input
                    id="confirmPassword" autoComplete="new-password" placeholder="••••••••"
                    type={showPasswords ? 'text' : 'password'}
                    dir="ltr"
                    className="mt-2"
                    {...register('confirmPassword')}
                  />
                </div>
                <p className="-mt-3 text-xs text-muted-foreground md:col-span-2">استخدم ٨ أحرف على الأقل، تتضمن حرفًا إنجليزيًا ورقمًا.</p>
              </>
            )}
            <div className="md:col-span-2">
              <div className="users-role-heading">
                <h3 className="text-sm font-semibold">الأدوار المختارة ({selectedRoleIds.length})</h3>
                <div className="roles-search">
                  <Search size={16} />
                  <input type="search" aria-label="بحث في الأدوار" placeholder="بحث عن دور"
                    value={roleSearch} onChange={e => setRoleSearch(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') e.preventDefault(); }} />
                </div>
              </div>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {!filteredRoles.length && <p className="text-sm text-muted-foreground">لا توجد أدوار مطابقة</p>}
                {filteredRoles.map((role) => {
                  const checked = selectedRoleIds.map(Number).includes(role.id);
                  return (
                    <label
                      key={role.id}
                      className={checked ? 'user-option selected' : 'user-option'}
                    >
                      <Checkbox
                        checked={checked}
                        onCheckedChange={(value) => toggleRole(role.id, Boolean(value))}
                      />
                      <span>{role.label}</span>
                    </label>
                  );
                })}
              </div>
            </div>
            </div>
            <div className="flex justify-end gap-2 border-t px-5 py-4">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                إلغاء
              </Button>
              <Button type="submit" disabled={isSaving}>
                {isSaving ? 'جارٍ الحفظ...' : 'حفظ المستخدم'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
