import { internalRoute } from '$lib/server/internal/handler';
import { deleteProspectAccount } from '$lib/server/services/internalService';

// A console account (instance token): deleted when g2-erp purges an inactive prospect — only an
// account in no organization, never a superadmin (DECISIONS.md §46).
export const DELETE = internalRoute(({ params }) => deleteProspectAccount(params.sub!));
