import { useEffect, useMemo, useState } from 'react';
import Swal from 'sweetalert2';
import './roles.css';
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
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from 'src/components/ui/accordion';
import { useAuth } from 'src/features/auth/hooks/useAuth';
import { useTranslation } from 'react-i18next';
import { Users, UserCog, KeyRound, Pencil, Plus, Search, ShieldCheck, Trash2, X } from 'lucide-react';
import {
  createRole,
  deleteRole,
  editRole,
  fetchRolePermissionCatalog,
  fetchRoles,
  getRoleById,
} from '../api/roleService';

type Permission = { pageId: number; actionId: number };
type Role = {
  id: number;
  code: string;
  name_en: string;
  name_ar: string;
  is_system: boolean;
  permission_count: number;
  user_count: number;
  permissions?: Array<{ page_id: number; action_id: number }>;
};
type Page = {
  id: number;
  title_en: string;
  title_ar: string;
  route: string;
  module_id: number | null;
  module_name_en: string | null;
  module_name_ar: string | null;
};
type Action = { id: number; code: string; name_en: string; name_ar: string };
type RoleDraft = { roleCode: string; roleNameEn: string; roleNameAr: string };

const emptyDraft: RoleDraft = { roleCode: '', roleNameEn: '', roleNameAr: '' };
const permissionKey = (pageId: number, actionId: number) => `${pageId}:${actionId}`;
const apiError = (error: any) =>
  error?.response?.data?.error?.message || error?.response?.data?.message || 'حاول مرة أخرى.';

export default function RoleManagementPage() {
  const { i18n } = useTranslation();
  const { hasPermission, refreshPermissions } = useAuth();
  const isArabic = i18n.language.startsWith('ar');
  const canCreate = hasPermission('/roles', 'READ');
  const canEdit = hasPermission('/roles', 'READ');
  const canDelete = hasPermission('/roles', 'READ');

  const [roles, setRoles] = useState<Role[]>([]);
  const [pages, setPages] = useState<Page[]>([]);
  const [actions, setActions] = useState<Action[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [category, setCategory] = useState('all');
  const [pageSearch, setPageSearch] = useState('');
  const [search, setSearch] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<Role | null>(null);
  const [draft, setDraft] = useState<RoleDraft>(emptyDraft);
  const [permissions, setPermissions] = useState<Permission[]>([]);

  const loadData = async () => {
    try {
      setIsLoading(true);
      const [rolesResponse, catalogResponse] = await Promise.all([
        fetchRoles(),
        fetchRolePermissionCatalog(),
      ]);
      setRoles(rolesResponse.data || []);
      setPages((catalogResponse.data?.pages || []).filter((page: Page) => page.route !== '/subscription-management'));
      setActions(catalogResponse.data?.actions || []);
    } catch (error) {
      console.error(error);
      await Swal.fire({
        icon: 'error',
        title: 'تعذر تحميل الأدوار',
        text: 'تحقق من الاتصال ثم أعد المحاولة.',
      });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const filteredRoles = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return roles;
    return roles.filter((role) =>
      [role.code, role.name_en, role.name_ar].some((value) => value.toLowerCase().includes(query)),
    );
  }, [roles, search]);

  const moduleGroups = useMemo(() => {
    const groups = new Map<string, { label: string; pages: Page[] }>();
    for (const page of pages) {
      const key = String(page.module_id ?? 'other');
      if (!groups.has(key)) {
        groups.set(key, {
          label: isArabic
            ? page.module_name_ar || 'صفحات أخرى'
            : page.module_name_en || 'Other pages',
          pages: [],
        });
      }
      groups.get(key)!.pages.push(page);
    }
    return [...groups.entries()];
  }, [pages, isArabic]);

  const readAction = useMemo(() => actions.find((action) => action.code === 'READ'), [actions]);
  const selectedPermissions = useMemo(
    () =>
      new Set(
        permissions.map((permission) => permissionKey(permission.pageId, permission.actionId)),
      ),
    [permissions],
  );

  const hasPermissionFor = (pageId: number, actionId: number) =>
    selectedPermissions.has(permissionKey(pageId, actionId));

  const togglePermission = (pageId: number, action: Action, checked: boolean) => {
    setPermissions((current) => {
      if (!checked && action.code === 'READ')
        return current.filter((permission) => permission.pageId !== pageId);
      const currentKeys = new Set(
        current.map((permission) => permissionKey(permission.pageId, permission.actionId)),
      );
      if (checked) {
        currentKeys.add(permissionKey(pageId, action.id));
        if (action.code !== 'READ' && readAction)
          currentKeys.add(permissionKey(pageId, readAction.id));
      } else {
        currentKeys.delete(permissionKey(pageId, action.id));
      }
      return [...currentKeys].map((key) => {
        const [pageValue, actionValue] = key.split(':').map(Number);
        return { pageId: pageValue, actionId: actionValue };
      });
    });
  };

  const setPageFullAccess = (pageId: number, checked: boolean) => {
    setPermissions((current) => {
      const otherPages = current.filter((permission) => permission.pageId !== pageId);
      return checked
        ? [...otherPages, ...actions.map((action) => ({ pageId, actionId: action.id }))]
        : otherPages;
    });
  };

  const openCreate = () => {
    setEditingRole(null);
    setDraft(emptyDraft);
    setPermissions([]);
    setPageSearch('');
    setDialogOpen(true);
  };

  const openEdit = async (role: Role) => {
    try {
      setIsSaving(true);
      const response = await getRoleById(role.id);
      const details: Role = response.data;
      setEditingRole(details);
      setDraft({
        roleCode: details.code,
        roleNameEn: details.name_en,
        roleNameAr: details.name_ar,
      });
      setPermissions(
        (details.permissions || []).map((permission) => ({
          pageId: Number(permission.page_id),
          actionId: Number(permission.action_id),
        })),
      );
      setPageSearch('');
      setDialogOpen(true);
    } catch (error) {
      await Swal.fire({ icon: 'error', title: 'تعذر تحميل الدور', text: apiError(error) });
    } finally {
      setIsSaving(false);
    }
  };

  const saveRole = async () => {
    const payload = {
      roleNameEn: draft.roleNameEn.trim(),
      roleNameAr: draft.roleNameAr.trim(),
      permissions,
      ...(editingRole ? {} : { roleCode: draft.roleCode.trim().toUpperCase() }),
    };
    if (!payload.roleNameEn || !payload.roleNameAr) {
      await Swal.fire({
        icon: 'warning',
        title: 'بيانات ناقصة',
        text: 'أدخل اسم الدور بالعربية والإنجليزية.',
      });
      return;
    }
    if (!editingRole && !/^[A-Z][A-Z0-9_]{1,49}$/.test(payload.roleCode || '')) {
      await Swal.fire({
        icon: 'warning',
        title: 'كود غير صالح',
        text: 'ابدأ بحرف إنجليزي واستخدم أحرفًا كبيرة أو أرقامًا أو شرطة سفلية فقط.',
      });
      return;
    }
    if (!permissions.length) {
      await Swal.fire({
        icon: 'warning',
        title: 'الصلاحيات مطلوبة',
        text: 'اختر صلاحية واحدة على الأقل لهذا الدور.',
      });
      return;
    }
    try {
      setIsSaving(true);
      if (editingRole) await editRole(editingRole.id, payload);
      else await createRole(payload);
      await refreshPermissions();
      setDialogOpen(false);
      await Swal.fire({
        icon: 'success',
        title: editingRole ? 'تم تحديث الدور' : 'تم إنشاء الدور',
      });
      await loadData();
    } catch (error) {
      await Swal.fire({ icon: 'error', title: 'تعذر حفظ الدور', text: apiError(error) });
    } finally {
      setIsSaving(false);
    }
  };

  const removeRole = async (role: Role) => {
    const result = await Swal.fire({
      icon: 'warning',
      title: 'حذف الدور؟',
      text: 'لا يمكن حذف دور مرتبط بمستخدمين، ولا يمكن حذف أدوار النظام الأساسية.',
      showCancelButton: true,
      confirmButtonText: 'حذف',
      cancelButtonText: 'إلغاء',
      confirmButtonColor: '#dc2626',
    });
    if (!result.isConfirmed) return;
    try {
      await deleteRole(role.id);
      await Swal.fire({ icon: 'success', title: 'تم حذف الدور' });
      await loadData();
    } catch (error) {
      await Swal.fire({ icon: 'error', title: 'تعذر حذف الدور', text: apiError(error) });
    }
  };

  const systemCount = roles.filter(role => role.is_system).length;
  const tabs = [
    { id: 'all', label: 'الكل', count: roles.length },
    { id: 'system', label: 'أدوار النظام', count: systemCount },
    { id: 'custom', label: 'مخصصة', count: roles.length - systemCount },
  ];
  const visibleRoles = filteredRoles.filter(role =>
    category === 'all' || Boolean(role.is_system) === (category === 'system'));
  const query = pageSearch.trim().toLowerCase();
  const visibleGroups = moduleGroups.map(([id, group]) => ({
    id, label: group.label, pages: group.pages.filter(page =>
      [page.title_ar, page.title_en, page.route, group.label].some(name =>
        name?.toLowerCase().includes(query))),
  })).filter(group => group.pages.length);

  return (
    <div dir="rtl" className="roles-view">
      <header className="roles-intro">
        <div>
          <h1>الأدوار والصلاحيات</h1>
          <p>إدارة أدوار المستخدمين وتحديد صلاحيات الوصول إلى الصفحات.</p>
        </div>
        {canCreate && <Button className="gap-2 rounded-xl" onClick={openCreate}>
          <Plus size={18} />إضافة دور
        </Button>}
      </header>
      <section className="roles-panel">
        <div className="roles-tools">
          <div className="roles-tabs" role="group" aria-label="نوع الدور">
            {tabs.map(tab => <button key={tab.id} aria-pressed={category === tab.id}
              onClick={() => setCategory(tab.id)}>{tab.label}<span>{tab.count}</span></button>)}
          </div>
          <div className="roles-search">
            <Search size={17} />
            <input aria-label="بحث عن دور" placeholder="بحث باسم الدور أو الكود" value={search}
              onChange={event => setSearch(event.target.value)} />
            {search && <button aria-label="مسح البحث" onClick={() => setSearch('')}><X size={16}/></button>}
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="roles-table">
            <thead><tr>
              <th>الدور</th><th>كود الدور</th><th>النوع</th><th>الصلاحيات</th><th>المستخدمون</th>
              {(canEdit || canDelete) && <th>الإجراءات</th>}
            </tr></thead>
            <tbody>
              {isLoading || !visibleRoles.length ? <tr><td colSpan={canEdit || canDelete ? 6 : 5}>
                <div className="roles-empty" role="status">
                  {isLoading ? 'جارٍ تحميل الأدوار…' : !roles.length ? 'لا توجد أدوار بعد' : 'لا توجد أدوار مطابقة'}
                  {!isLoading && roles.length > 0 && <button onClick={() => { setSearch(''); setCategory('all'); }}>عرض كل الأدوار</button>}
                </div>
              </td></tr> : visibleRoles.map(role => {
                const name = isArabic ? role.name_ar : role.name_en;
                return <tr key={role.id}>
                  <td><div className="roles-name">
                    <span className={role.is_system ? 'system' : 'custom'}>
                      {role.is_system ? <ShieldCheck size={19}/> : <UserCog size={19}/>}
                    </span>
                    <div><strong dir="auto">{name}</strong><small dir="auto">{isArabic ? role.name_en : role.name_ar}</small></div>
                  </div></td>
                  <td><code dir="ltr">{role.code}</code></td>
                  <td><span className={'roles-tag ' + (role.is_system ? 'system' : 'custom')}>{role.is_system ? 'نظام' : 'مخصص'}</span></td>
                  <td><span className="roles-number"><KeyRound size={15}/>{Number(role.permission_count || 0)}</span></td>
                  <td><span className="roles-number"><Users size={16}/>{Number(role.user_count || 0)}</span></td>
                  {(canEdit || canDelete) && <td><div className="roles-actions">
                    {canEdit && <button aria-label={'تعديل ' + name} onClick={() => void openEdit(role)}><Pencil size={15}/>تعديل</button>}
                    {canDelete && !role.is_system && <button className="remove" aria-label={'حذف ' + name} title="حذف" onClick={() => void removeRole(role)}><Trash2 size={16}/></button>}
                  </div></td>}
                </tr>;
              })}
            </tbody>
          </table>
        </div>
      </section>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent
          dir="rtl"
          className="roles-editor role-dialog flex max-h-[92dvh] w-[96vw] flex-col gap-0 overflow-hidden p-0 sm:max-w-5xl"
        >
          <DialogHeader className="border-b px-6 py-5 pl-14 text-right">
            <DialogTitle>{editingRole ? 'تعديل الدور والصلاحيات' : 'إضافة دور جديد'}</DialogTitle>
            <DialogDescription>
              {editingRole
                ? 'يمكنك تعديل اسم الدور وصلاحياته مع الاحتفاظ بالكود الحالي.'
                : 'اختر كودًا ثابتًا للدور ثم امنحه صلاحياته.'}
            </DialogDescription>
          </DialogHeader>
          <div className="min-h-0 space-y-5 overflow-y-auto p-5">
          <div className="grid gap-4 md:grid-cols-3">
            <div>
              <Label htmlFor="roleCode">كود الدور</Label>
              <Input
                id="roleCode"
                dir="ltr"
                value={draft.roleCode}
                disabled={Boolean(editingRole)}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    roleCode: event.target.value.toUpperCase(),
                  }))
                }
                placeholder="SALES_MANAGER"
              />
              <p className="mt-1 text-xs text-muted-foreground">لا يتغير بعد إنشاء الدور.</p>
            </div>
            <div>
              <Label htmlFor="roleNameAr">الاسم بالعربية</Label>
              <Input
                id="roleNameAr"
                value={draft.roleNameAr}
                onChange={(event) =>
                  setDraft((current) => ({ ...current, roleNameAr: event.target.value }))
                }
              />
            </div>
            <div>
              <Label htmlFor="roleNameEn">الاسم بالإنجليزية</Label>
              <Input
                id="roleNameEn"
                dir="ltr"
                value={draft.roleNameEn}
                onChange={(event) =>
                  setDraft((current) => ({ ...current, roleNameEn: event.target.value }))
                }
              />
            </div>
          </div>
          <section className="roles-permissions">
            <div className="roles-tools">
              <div><h2 className="font-bold">صلاحيات الصفحات</h2>
                <p>التصدير والتنزيل يتطلبان القراءة. إلغاء القراءة يلغي صلاحيات الصفحة كلها.</p>
              </div>
              <div className="roles-search"><Search size={16}/>
                <input type="search" aria-label="بحث في الصفحات" placeholder="بحث عن صفحة أو قسم" value={pageSearch} onChange={e => setPageSearch(e.target.value)}/>
              </div>
            </div>
            {!visibleGroups.length && <div className="roles-empty">لا توجد صفحات مطابقة</div>}
            <Accordion type="multiple" key={query ? 'search' : 'browse'}
              value={query ? visibleGroups.map(group => group.id) : undefined}
              defaultValue={moduleGroups.slice(0,1).map(([id]) => id)}>
              {visibleGroups.map(group => (
                <AccordionItem key={group.id} value={group.id}>
                  <AccordionTrigger className="gap-3 px-4 hover:no-underline" disabled={!!query}>
                    <span className="flex-1 text-start font-semibold">{group.label}</span>
                    <span className="text-xs text-muted-foreground">
                      {group.pages.filter(page => readAction && hasPermissionFor(page.id, readAction.id)).length} من {group.pages.length}
                    </span>
                  </AccordionTrigger>
                  <AccordionContent className="pb-0">
                    <div className="overflow-x-auto">
                      <table className="roles-matrix">
                        <thead><tr><th>الصفحة</th>{actions.map(action => <th key={action.id}>{isArabic ? action.name_ar : action.name_en}</th>)}<th>الكل</th></tr></thead>
                        <tbody>{group.pages.map(page => {
                          const title = isArabic ? page.title_ar : page.title_en;
                          const count = actions.filter(action => hasPermissionFor(page.id, action.id)).length;
                          return <tr key={page.id}>
                            <td>{title}<small dir="ltr">{page.route}</small></td>
                            {actions.map(action => <td key={action.id}>
                              <Checkbox aria-label={title + ' - ' + action.name_ar} checked={hasPermissionFor(page.id, action.id)}
                                onCheckedChange={checked => togglePermission(page.id, action, checked === true)}/>
                            </td>)}
                            <td><Checkbox aria-label={'كل صلاحيات ' + title}
                              checked={count === 0 ? false : count === actions.length ? true : 'indeterminate'}
                              onCheckedChange={checked => setPageFullAccess(page.id, checked === true)}/></td>
                          </tr>;
                        })}</tbody>
                      </table>
                    </div>
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </section>
          </div>
          <div className="flex items-center gap-3 border-t px-5 py-4">
            <span className="me-auto text-sm font-medium">{permissions.length} صلاحية مختارة</span>
            <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
              إلغاء
            </Button>
            <Button type="button" disabled={isSaving} onClick={() => void saveRole()}>
              {isSaving ? 'جارٍ الحفظ...' : 'حفظ الدور'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
