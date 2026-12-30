// Transfers from fans are paid against real project expenses, never into free cash.
export const FUNDING_RULES = Object.freeze({
  cashToIncome: 0.75,
  maxAnnualIncome: 50_000_000,
  maxHistoricCash: 20_000_000,
  maxProjectShare: 0.20,
  maxIncomeShare: 0.02,
  maxPerProject: 500_000,
  lifetimeLimit: 1_500_000,
  operatingReserve: 1 / 12,
  minSeasonsBetweenOffers: 3,
  validDays: 180,
  baseChance: 0.12
});

const year = season => Number(/^\d{4}(?=\/)/.exec(season)?.[0]);
const nonnegative = value => Number.isFinite(value) ? Math.max(0,value) : 0;

export function rememberFundingSeason(club, observation) {
  const state = club.fanFunding ??= {};
  const history = state.history ?? [];
  if (!Number.isFinite(year(observation.season)) || history.some(row => row.season === observation.season)) return state;
  state.history = [observation, ...history].sort((a,b)=>year(b.season)-year(a.season)).slice(0,2);
  return state;
}

export function projectContribution({state, career, season, cash, peak, obligations, mood, reputation, roll, project}) {
  const rules=FUNDING_RULES, current=year(season), history=state?.history;
  if (!project || !Number.isSafeInteger(project.cost) || project.cost<=0 || !Number.isFinite(current)) return 0;
  if (!Array.isArray(history) || history.length!==2 ||
      history.some((row,i)=>year(row.season)!==current-i-1 || !Number.isFinite(row.income) || row.income<=0 ||
        !Number.isFinite(row.expense) || row.expense<=0 || !Number.isFinite(row.peak))) return 0;
  if (![cash, peak, obligations, mood, reputation, roll].every(Number.isFinite) || obligations<0 || roll<0 ||
      mood<60 || current-year(state.lastOffer)<rules.minSeasonsBetweenOffers ||
      current-year(career?.lastOffer)<rules.minSeasonsBetweenOffers) return 0;

  const income=(history[0].income+history[1].income)/2;
  const expense=(history[0].expense+history[1].expense)/2;
  const maximumCash=Math.max(cash,peak,...history.map(row=>row.peak));
  if (income>rules.maxAnnualIncome || maximumCash>Math.min(rules.maxHistoricCash,income*rules.cashToIncome)) return 0;
  const operatingCash=cash-obligations;
  // A project cannot consume the operating reserve, even with assistance.
  const ceiling=Math.min(project.cost*rules.maxProjectShare,income*rules.maxIncomeShare,rules.maxPerProject,
    rules.lifetimeLimit-nonnegative(state.paid),rules.lifetimeLimit-nonnegative(career?.paid));
  const amount=Math.max(0,Math.floor(ceiling/1000)*1000);
  if (!amount || operatingCash-project.cost+amount<expense*rules.operatingReserve) return 0;

  const chance=rules.baseChance*((mood+50)/120)*Math.min(1.2,0.75+reputation/200);
  return roll<chance ? amount : 0;
}

export function acceptedContribution(offer, project, {season, today, cash, obligations}) {
  if (!offer || offer.status!=='accepted' || offer.season!==season || today>offer.expires ||
      offer.project!==project.key || offer.cost!==project.cost || !Number.isSafeInteger(offer.amount) ||
      offer.amount<=0 || offer.amount>Math.min(FUNDING_RULES.maxPerProject,project.cost*FUNDING_RULES.maxProjectShare) ||
      ![cash,obligations,offer.reserve].every(Number.isFinite) || obligations<0 || offer.reserve<0 ||
      cash-obligations-(project.cost-offer.amount)<offer.reserve) return 0;
  return offer.amount;
}
