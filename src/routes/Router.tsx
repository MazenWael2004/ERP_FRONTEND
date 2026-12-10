// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore
import { lazy } from 'react';
import { Navigate, createBrowserRouter } from 'react-router-dom';
import Loadable from '../layouts/full/shared/loadable/Loadable';
import ProtectedRoute from '../shared/components/ProtectedRoute'; // Adjust the path if needed
import AddNewContract from 'src/features/crm/contracts/pages/AddContract';
import { element } from 'prop-types';
import ViewUsers from '../features/users/pages/UserManagementPage';
import AddNewCollection from 'src/features/crm/collections/pages/AddCollection';
import CollectionRemittancesPage from
  '../features/crm/contracts/pages/CollectionRemittancesPage';
import CollectionTransfersPage from 'src/features/crm/collection-transfers/pages/CollectionTransfersPage';
import CollectionTransferSettlementsPage from 'src/features/crm/collection-transfers/pages/CollectionTransferSettlementsPage';
import FinancialHistoryPage from 'src/features/crm/financial-history/pages/FinancialHistoryPage';
import ContractRefundsPage from 'src/features/crm/contract-refunds/pages/ContractRefundsPage';
import NewContact from '../features/contacts/pages/AddContact';
import ViewZones from '../features/zones/pages/ViewZones';
import RoleManagementPage from 'src/features/roles/pages/RoleManagementPage';
import EditJob from 'src/features/jobs/pages/EditJob';
import Unauthorized from 'src/shared/pages/Unauthorized';
import ViewJobs from '../features/jobs/pages/ViewJobs';
import AdditionalServiceRequestPage from 'src/features/crm/requests/pages/AdditionalServiceRequestPage';
import HardwareRequestPage from 'src/features/crm/requests/pages/HardwareRequestPage';
import HardwareFollowUpPage from 'src/features/crm/requests/pages/HardwareFollowUpPage';
import AdditionalServiceApprovalsPage from 'src/features/crm/requests/pages/AdditionalServiceApprovalsPage';
import ViewEmployees from '../features/employees/pages/ViewEmployees';
import ViewCustomers from '../features/customers/pages/ViewCustomers';
import NewCustomer from 'src/features/customers/pages/NewCustomer';
import EditCustomer from 'src/features/customers/pages/EditCustomer';
import ViewPrograms from 'src/features/programs/pages/ViewPrograms';
import NewProgram from 'src/features/programs/pages/NewProgram';
import EditProgram from 'src/features/programs/pages/EditProgram';
import ViewPricings from 'src/features/pricings/pages/ViewPricings';
import NewPricing from 'src/features/pricings/pages/NewPricing';
import Announcements from 'src/features/crm/management/pages/InternalCommunications';
import ViewUncollectedTargets from 'src/features/crm/collections/pages/ViewUncollectedTargets';
import OutstandingReport from 'src/features/crm/collections/pages/OutstandingRecivablesReport';

import OperationalReports from 'src/features/crm/reports/pages/OperationalReports';
import SubscriptionDuesReport from 'src/features/crm/reports/pages/SubscriptionDuesReport';
import RefundedCollectionsReport from 'src/features/crm/reports/pages/RefundedCollectionsReport';
import AdditionalServiceRequestsReport from 'src/features/crm/reports/pages/AdditionalServiceRequestsReport';
import ActionHistoryReport from 'src/features/crm/reports/pages/ActionHistoryReport';
import ContractChangeHistoryReport from 'src/features/crm/reports/pages/ContractChangeHistoryReport';
import TargetAssignmentHistoryReport from 'src/features/crm/reports/pages/TargetAssignmentHistoryReport';
import TicketHistoryAuditReport from 'src/features/crm/reports/pages/TicketHistoryAuditReport';
import RejectedContractsReport from 'src/features/crm/reports/pages/RejectedContractsReport';
import MasterfileReport from 'src/features/crm/reports/pages/MasterfileReport';
import CustomerAccountStatement from 'src/features/crm/reports/pages/CustomerAccountStatement';
import SubscriptionStatement from 'src/features/crm/reports/pages/SubscriptionStatement';
import ContractContactsReport from 'src/features/crm/reports/pages/ContractContactsReport';
import TicketWorkflowSearchablePage from 'src/features/crm/tickets/pages/TicketWorkflowSearchablePage';
import CreateTicketWithAttachmentsPage from 'src/features/crm/tickets/pages/CreateTicketWithAttachmentsPage';
import AddTargetPlan from 'src/features/crm/targets/pages/AddTargetPlan';
import TargetAssignments from 'src/features/crm/contracts/pages/TargetAssignments';
import TargetTransfersPage from 'src/features/crm/contracts/pages/TargetTransfersPage';
import AssignedContracts from 'src/features/crm/targets/pages/AssignedContracts';
import OutstandingMonthlySubscriptions from 'src/features/crm/collections/pages/OutstandingMonthlySubscriptions';
import ToDoList from 'src/features/crm/tasks/pages/ToDoList';
import TaskDetails from 'src/features/crm/tasks/pages/TaskDetails';
import InstallationAssignment from 'src/features/crm/tasks/pages/AssignInstallation';
import ManagerOfAll from 'src/features/crm/management/pages/ManagerOfAll';
import CollectAdditionalServices from 'src/features/crm/collections/pages/CollectAdditionalServices';
import CollectJoiningFees from 'src/features/crm/collections/pages/CollectJoiningFees';
import SubscriptionCollections from 'src/features/crm/collections/pages/SubscriptionCollections';
import UserZoneAssignments from 'src/features/administration/user-zones/pages/UserZoneAssignments';
import BankManagementPage from 'src/features/administration/banks/pages/BankManagementPage';
import ContractFollowUp from 'src/features/crm/contracts/pages/ContractFollowUp';
import ContractTypesManagementPage from 'src/features/contract-types/pages/ContractTypesManagementPage';
import TopManagementDashboard from 'src/features/crm/dashboard/pages/TopManagementDashboard';
import FieldVisitsReport from 'src/features/crm/reports/pages/FieldVisitsReport';
import SubscriptionSettingsPage from 'src/features/administration/subscription-settings/pages/SubscriptionSettingsPage';
import HardwareManagementPage from 'src/features/administration/hardware/pages/HardwareManagementPage';
import SubscriptionManagementPage from 'src/features/administration/subscriptions/pages/SubscriptionManagementPage';
/* ***Layouts**** */
const FullLayout = Loadable(lazy(() => import('../layouts/full/FullLayout')));
const BlankLayout = Loadable(lazy(() => import('../layouts/blank/BlankLayout')));

// Authentication
const Login = Loadable(lazy(() => import('../features/auth/pages/LoginPage')));
const Register2 = Loadable(lazy(() => import('../views/authentication/auth2/Register')));
const Maintainance = Loadable(lazy(() => import('../views/authentication/Maintainance')));

// Dashboards
const Modern = Loadable(lazy(() => import('../views/dashboards/Modern')));

// Pages
const UserProfile = Loadable(lazy(() => import('../views/pages/user-profile/UserProfile')));
const Employees = Loadable(lazy(() => import('../features/employees/pages/ViewEmployees')));

const Jobs = Loadable(lazy(() => import('../features/jobs/pages/ViewJobs')));

const NewEmployee = Loadable(lazy(() => import('../features/employees/pages/NewEmployee')));
const EditEmployee = Loadable(lazy(() => import('../features/employees/pages/EditEmployee')));
const LauncherPage = Loadable(lazy(() => import('../features/launcher/pages/LauncherPage')));
const NewJob = Loadable(lazy(() => import('../features/jobs/pages/NewJob')));
// Apps
const Notes = Loadable(lazy(() => import('../views/apps/notes/Notes')));
const Form = Loadable(lazy(() => import('../views/utilities/form/Form')));
const Table = Loadable(lazy(() => import('../views/utilities/table/Table')));
const Tickets = Loadable(lazy(() => import('../views/apps/tickets/Tickets')));
const CreateTickets = Loadable(lazy(() => import('../views/apps/tickets/CreateTickets')));
const Blog = Loadable(lazy(() => import('../views/apps/blog/Blog')));
const BlogDetail = Loadable(lazy(() => import('../views/apps/blog/BlogDetail')));

// Icons
const SolarIcon = Loadable(lazy(() => import('../views/icons/SolarIcon')));

// Error
const Error = Loadable(lazy(() => import('../views/authentication/Error')));

// pageId is HARDCODED ,, fix later.....
const Router = [
  {
    path: '/',
    element: (
      <ProtectedRoute>
        <FullLayout />
      </ProtectedRoute>
    ),
    children: [
      { index: true, element: <Modern /> },
      {
        path: '/dashboard',
        element: (
          <ProtectedRoute route="/dashboard" action_code="READ">
            <TopManagementDashboard />
          </ProtectedRoute>
        ),
      },

      { path: 'apps/notes', element: <Notes /> },
      { path: 'utilities/form', element: <Form /> },
      { path: 'utilities/table', element: <Table /> },
      { path: 'apps/tickets', element: <Tickets /> },
      { path: 'apps/tickets/create', element: <CreateTickets /> },
      { path: 'apps/blog/post', element: <Blog /> },
      { path: 'apps/blog/detail/:id', element: <BlogDetail /> },
      { path: 'user-profile', element: <UserProfile /> },
      { path: 'icons/iconify', element: <SolarIcon /> },
      {
        path: 'users',
        element: (
          <ProtectedRoute route="/users" action_code="READ">
            <ViewUsers />
          </ProtectedRoute>
        ),
      },
      {
        path: 'users/new-user',
        element: (
          <ProtectedRoute route="/users" action_code="CREATE">
            <ViewUsers />
          </ProtectedRoute>
        ),
      },
      {
        path: 'users/edit',
        element: (
          <ProtectedRoute route="/users" action_code="WRITE">
            <ViewUsers />
          </ProtectedRoute>
        ),
      },
      {
        path: 'contract-types',
        element: (
          <ProtectedRoute route="/contract-types" action_code="READ">
            <ContractTypesManagementPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'subscription-management',
        element: (
          <ProtectedRoute route="/subscription-management" action_code="READ">
            <SubscriptionManagementPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'hardware-management',
        element: (
          <ProtectedRoute route="/hardware-management" action_code="READ">
            <HardwareManagementPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'subscription-settings',
        element: (
          <ProtectedRoute route="/subscription-settings" action_code="READ">
            <SubscriptionSettingsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'zones',
        element: (
          <ProtectedRoute route="/zones" action_code="READ">
            <ViewZones />
          </ProtectedRoute>
        ),
      },
      {
        path: 'user-zone-assignments',
        element: (
          <ProtectedRoute route="/user-zone-assignments" action_code="READ">
            <UserZoneAssignments />
          </ProtectedRoute>
        ),
      },
      {
        path: 'banks',
        element: (
          <ProtectedRoute route="/banks" action_code="READ">
            <BankManagementPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'roles/edit',
        element: (
          <ProtectedRoute route="/roles" action_code="WRITE">
            <RoleManagementPage />
          </ProtectedRoute>
        ),
      },
      // {
      //   path:'collection-remittances',
      //   element: (
         
      //       <CollectionRemittancesPage />
     
      //   ),
      // },
      {
        path:'collection-transfers',
        element: (
          <ProtectedRoute route="/collection-transfers" action_code="READ">
            <CollectionTransfersPage />
          </ProtectedRoute>
        ),
      },
      {
        path:'collection-transfer-settlements',
        element: (
          <ProtectedRoute route="/collection-transfer-settlements" action_code="READ">
            <CollectionTransferSettlementsPage />
          </ProtectedRoute>
        ),
      },
      {
        path:'contract-refunds',
        element: (
          <ProtectedRoute route="/contract-refunds" action_code="READ">
            <ContractRefundsPage />
          </ProtectedRoute>
        ),
      },
      { path: 'financial-history', element: <FinancialHistoryPage /> },
      { path: 'additional-service-requests-report', element: <ProtectedRoute route="/additional-service-requests-report" action_code="READ"><AdditionalServiceRequestsReport /></ProtectedRoute> },
      {
        path: 'refunded-collections-report',
        element: (
          <ProtectedRoute route="/refunded-collections-report" action_code="READ">
            <RefundedCollectionsReport />
          </ProtectedRoute>
        ),
      },
      {
        path: 'roles',
        element: (
          <ProtectedRoute route="/roles" action_code="READ">
            <RoleManagementPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'roles/new-role',
        element: (
          <ProtectedRoute route="/roles" action_code="CREATE">
            <RoleManagementPage />
          </ProtectedRoute>
        ),
      },
      { path: '/unauthorized', element: <Unauthorized /> },
      { path: '/announcements', element: <Announcements /> },
      { path: '*', element: <Navigate to="/auth/404" replace /> },
      {
         path: 'programs',
        element: (
          <ProtectedRoute route="/programs" action_code="READ">
            <ViewPrograms />
          </ProtectedRoute>
        ),
      },
      {
         path: 'programs/new-program',
        element: (
          <ProtectedRoute route="/programs" action_code="CREATE">
            <NewProgram />
          </ProtectedRoute>
        ),
      },
       {
         path: 'programs/edit',
        element: (
          <ProtectedRoute route="/programs" action_code="WRITE">
            <EditProgram />
          </ProtectedRoute>
        ),
      },
      {
        path:'add-new-collection',
        element: (
          // <ProtectedRoute route="/collections" action_code="CREATE">
            <AddNewCollection />
          // </ProtectedRoute>
        ),
      },
      {
        path: '/add-new-contract',
        element: (
          <ProtectedRoute route="/add-new-contract" action_code="READ">
            <AddNewContract />
           </ProtectedRoute>
        ),
      },
      {
        path: '/add-new-request',
        element: (
          <ProtectedRoute route="/add-new-request" action_code="READ">
            <AdditionalServiceRequestPage key="services" />
          </ProtectedRoute>
        ),
      },
      {
        path: '/hardware-request',
        element: (
          <ProtectedRoute route="/hardware-request" action_code="READ">
            <HardwareRequestPage />
          </ProtectedRoute>
        ),
      },
      {
        path: '/hardware-follow-up',
        element: (
          <ProtectedRoute route="/hardware-follow-up" action_code="READ">
            <HardwareFollowUpPage />
          </ProtectedRoute>
        ),
      },
      {
        path: '/additional-service-requests',
        element: (
          <ProtectedRoute route="/additional-service-requests" action_code="READ">
            <AdditionalServiceApprovalsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: '/collect-additional-services',
        element: (
          <ProtectedRoute route="/collect-additional-services" action_code="READ">
            <CollectAdditionalServices />
          </ProtectedRoute>
        ),
      },
      {
        path: '/collect-joining-fees',
        element: (
          <ProtectedRoute route="/collect-joining-fees" action_code="READ">
            <CollectJoiningFees />
          </ProtectedRoute>
        ),
      },
      {
        path: '/collect-subscriptions',
        element: (
          <ProtectedRoute route="/collect-subscriptions" action_code="READ">
            <SubscriptionCollections />
          </ProtectedRoute>
        ),
      },
      {
        
        path: '/contract-follow-up',
        element:( 
        <ProtectedRoute route="/contract-follow-up" action_code="READ">
        <ContractFollowUp />
        </ProtectedRoute>
        )
      },
      {
        path: '/contract-target-assignment',
        element: <ProtectedRoute route="/contract-target-assignment" action_code="READ"><TargetAssignments /></ProtectedRoute>,
      },
      {
        path: '/target-transfers',
        element: <ProtectedRoute route="/target-transfers" action_code="READ"><TargetTransfersPage /></ProtectedRoute>,
      },
      {
        path: '/field-visits-report',
        element: (
          <ProtectedRoute route="/field-visits-report" action_code="READ">
            <FieldVisitsReport />
          </ProtectedRoute>
        ),
      },
      {
        path: '/operational-reports',
        element: <OperationalReports />,
      },
      {
        path: '/customer-account-statement',
        element: (
          <ProtectedRoute route="/customer-account-statement" action_code="READ">
            <CustomerAccountStatement />
          </ProtectedRoute>
        ),
      },
      { path: '/subscription-statement', element: <ProtectedRoute route="/operational-reports" action_code="READ"><SubscriptionStatement /></ProtectedRoute> },
      {
        path: '/subscription-dues-report',
        element: (
          <ProtectedRoute route="/subscription-dues-report" action_code="READ">
            <SubscriptionDuesReport />
          </ProtectedRoute>
        ),
      },
      {
        path: '/target-assignment-history-report',
        element: <ProtectedRoute route="/target-assignment-history-report" action_code="READ"><TargetAssignmentHistoryReport /></ProtectedRoute>,
      },
      { path: '/contract-change-history-report', element: <ProtectedRoute route="/contract-change-history-report" action_code="READ"><ContractChangeHistoryReport /></ProtectedRoute> },
      {
        path: '/action-history-report',
        element: <ActionHistoryReport />,
      },      {
        path: '/ticket-history-audit-report',
        element: <ProtectedRoute route="/ticket-history-audit-report" action_code="READ"><TicketHistoryAuditReport /></ProtectedRoute>,
      },      {
        path: '/rejected-contracts-report',
        element: <RejectedContractsReport />,
      },      {
        path: '/masterfile-report',
        element: <MasterfileReport />,
      },
      {
        path: '/contract-contacts-report',
        element: (
          <ProtectedRoute route="/contract-contacts-report" action_code="READ">
            <ContractContactsReport />
          </ProtectedRoute>
        ),
      },
      { path: '/customer-tickets', element: <Navigate to="/tickets" replace /> },
      {
        path: '/tickets',
        element: <ProtectedRoute route="/tickets" action_code="READ"><TicketWorkflowSearchablePage /></ProtectedRoute>,
      },
      {
        path: '/create-ticket',
        element: <ProtectedRoute route="/create-ticket" action_code="READ"><CreateTicketWithAttachmentsPage /></ProtectedRoute>,
      },
      {
        path: '/my-targets',
        element: <Navigate to="/targets" replace />,
      },
      {
        path: '/targets',
        element: <ProtectedRoute route="/collect-subscriptions" action_code="READ"><AssignedContracts /></ProtectedRoute>,
      },
      {
        path:'/assigned-contracts',
        element: <Navigate to="/targets" replace />,
      }
    ],
  },
  {
    path: '/',
    element: <BlankLayout />,
    children: [
      { path: 'login', element: <Login /> },
      { path: 'auth/auth2/register', element: <Register2 /> },
      { path: 'auth/maintenance', element: <Maintainance /> },
      { path: '404', element: <Error /> },
      { path: 'auth/404', element: <Error /> },

      { path: '*', element: <Navigate to="/auth/404" replace /> },
      {
        path: 'desk',
        element: (
          <ProtectedRoute>
            <LauncherPage />
          </ProtectedRoute>
        ),
      },

    ],
  },
];

const router = createBrowserRouter(Router);

export default router;
