(function (x) {
  const INCOME = ["Monthly income", "Additional income"];
  const EXPENSE = [
    "Accommodation",
    "Food and groceries",
    "Transportation",
    "Utilities",
    "Education",
    "Healthcare",
    "Debt repayments",
  ];
  const CURRENCIES = ["NGN", "USD", "EUR", "PHP", "GBP"];
  const cents = (v) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.round(n * 100) : 0;
  };
  function summarise(list, budgets = {}, monthlyBudget = 0) {
    let income = 0,
      spent = 0,
      saved = 0;
    const by = {};
    for (const t of list) {
      const c = cents(t.amount);
      if (c <= 0) continue;
      if (t.kind === "income") income += c;
      else if (t.kind === "saving") saved += c;
      else spent += c;
      by[t.category] = (by[t.category] || 0) + c;
    }
    for (const k in by) by[k] /= 100;
    const over = Object.keys(by).filter(
      (k) =>
        !INCOME.includes(k) &&
        list.some((t) => t.category === k && t.kind === "expense") &&
        budgets[k] > 0 &&
        by[k] > budgets[k],
    );
    return {
      income: income / 100,
      spent: spent / 100,
      saved: saved / 100,
      balance: (income - spent) / 100,
      budgetUsed: (spent + saved) / 100,
      budgetRemaining: monthlyBudget > 0 ? (Math.round(monthlyBudget * 100) - spent - saved) / 100 : null,
      rate: income > 0 ? ((income - spent) / income) * 100 : null,
      by,
      over,
    };
  }
  Object.assign(x, { INCOME, EXPENSE, CURRENCIES, summarise });
})(typeof module === "object" ? module.exports : window);
