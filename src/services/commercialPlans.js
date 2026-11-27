import axios from 'axios';
import { applyRemotePlans } from '../config/pricingTiers';

/** Busca a oferta oficial. Se a API não responder, a tela continua com a tabela local da V94. */
export async function loadCommercialPlans() {
  try {
    const response = await axios.get('/api/public/billing/plans');
    const plans = response?.data?.plans;
    if (!Array.isArray(plans) || plans.length === 0) return null;
    return applyRemotePlans(plans);
  } catch {
    return null;
  }
}
