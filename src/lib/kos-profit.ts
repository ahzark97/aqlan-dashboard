// The sums behind the free calculator (/kalkulator-kos), per month.
export function kosProfit({ rooms, rent, full, costs, capital }: { rooms: number; rent: number; full: number; costs: number; capital: number }) {
  const income = Math.round((rooms * rent * full) / 100);
  const profit = income - costs;
  return {
    income,
    costs,
    profit,
    breakEven: rent > 0 ? Math.ceil(costs / rent) : null, // rooms that have to be rented out to cover the costs
    emptyDay: Math.round(rent / 30),
    payback: capital > 0 && profit > 0 ? capital / (profit * 12) : null, // years
  };
}
