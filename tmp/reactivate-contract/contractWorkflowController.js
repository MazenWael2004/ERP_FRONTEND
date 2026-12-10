import ContractWorkflowService from './contractWorkflowService.js';
const userId = (req) => Number(req.user?.userId);
class ContractWorkflowController {
  async list(req, res, next) { try { res.json({ data: await ContractWorkflowService.list(userId(req), req.query) }); } catch (error) { next(error); } }
  async installationReady(req, res, next) { try { res.json({ data: await ContractWorkflowService.installationReady(userId(req)) }); } catch (error) { next(error); } }
  async customerDocuments(req, res, next) { try { res.json({ data: await ContractWorkflowService.customerDocuments(Number(req.params.contractId), userId(req)) }); } catch (error) { next(error); } }
  async updateCustomerDocuments(req, res, next) { try { const ids=JSON.parse(req.body?.deletedDocumentIds||'[]'); const names=JSON.parse(req.body?.documentNames||'[]'); res.json({ data: await ContractWorkflowService.updateCustomerDocuments(Number(req.params.contractId),userId(req),ids,names,req.files||[]) }); } catch (error) { next(error); } }
  async history(req, res, next) { try { res.json({ data: await ContractWorkflowService.getHistory(Number(req.params.contractId)) }); } catch (error) { next(error); } }
  async technicians(req, res, next) { try { res.json({ data: await ContractWorkflowService.technicians(Number(req.params.contractId), userId(req)) }); } catch (error) { next(error); } }
  async check(req, res, next) { try { res.json({ data: await ContractWorkflowService.check(Number(req.params.contractId), userId(req), req.body?.note) }); } catch (error) { next(error); } }
  async approve(req, res, next) { try { res.json({ data: await ContractWorkflowService.approve(Number(req.params.contractId), userId(req), req.body?.note) }); } catch (error) { next(error); } }
  async assignTechnician(req, res, next) { try { res.json({ data: await ContractWorkflowService.assignTechnician(Number(req.params.contractId), userId(req), req.body?.supervisorId, req.body?.technicianId, req.body?.note) }); } catch (error) { next(error); } }
  async reject(req, res, next) { try { res.json({ data: await ContractWorkflowService.reject(Number(req.params.contractId), userId(req), req.body?.reason) }); } catch (error) { next(error); } }
  async install(req, res, next) { try { res.json({ data: await ContractWorkflowService.install(Number(req.params.contractId), userId(req), req.body?.note, req.body?.userLat, req.body?.userLong) }); } catch (error) { next(error); } }
  async activate(req, res, next) { try { res.json({ data: await ContractWorkflowService.activate(Number(req.params.contractId), userId(req), req.body?.note) }); } catch (error) { next(error); } }
  async returnToManager(req, res, next) { try { res.json({ data: await ContractWorkflowService.returnToManager(Number(req.params.contractId), userId(req), req.body?.reason) }); } catch (error) { next(error); } }
  async addNote(req, res, next) { try { res.json({ data: await ContractWorkflowService.addNote(Number(req.params.contractId), userId(req), req.body?.note) }); } catch (error) { next(error); } }
  async updatePendingCustomer(req, res, next) { try { res.json({ data: await ContractWorkflowService.updatePendingCustomer(Number(req.params.contractId), userId(req), req.body) }); } catch (error) { next(error); } }
  async updatePendingBilling(req, res, next) { try { res.json({ data: await ContractWorkflowService.updatePendingBilling(Number(req.params.contractId), userId(req), req.body) }); } catch (error) { next(error); } }
}
export default new ContractWorkflowController();
