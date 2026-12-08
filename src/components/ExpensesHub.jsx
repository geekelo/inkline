import { useMemo, useState } from 'react'
import {
  addEntry,
  buildExpenseOverview,
  formatMoney,
  removeEntry,
  updateBudgets,
} from '../lib/expenses'
import { padLabel } from '../lib/storage'

const emptyForm = {
  type: 'outflow',
  amount: '',
  source: '',
  category: 'Food',
  note: '',
  date: new Date().toISOString().slice(0, 10),
  pageId: '',
  padId: '',
}

function growthLabel(item, currency) {
  if (item.percent == null && !item.previous) {
    return item.amount ? 'New source' : 'No income yet'
  }
  if (item.percent == null) return formatMoney(item.delta, currency)
  const sign = item.delta > 0 ? '+' : ''
  return `${sign}${item.percent.toFixed(0)}% · ${sign}${formatMoney(item.delta, currency)}`
}

export default function ExpensesHub({ expenses, onChange, pages = [] }) {
  const [form, setForm] = useState(emptyForm)
  const [budgetForm, setBudgetForm] = useState({
    day: expenses.budgets.day ?? '',
    month: expenses.budgets.month ?? '',
    year: expenses.budgets.year ?? '',
  })
  const [pendingDelete, setPendingDelete] = useState(null)
  const overview = useMemo(() => buildExpenseOverview(expenses), [expenses])
  const money = (value) => formatMoney(value, overview.currency)
  const selectedPage = useMemo(
    () => pages.find((page) => page.id === form.pageId) || null,
    [pages, form.pageId],
  )
  const pagePads = selectedPage?.pads || []
  const pageLookup = useMemo(() => new Map(pages.map((page) => [page.id, page])), [pages])

  function patchForm(field, value) {
    setForm((current) => {
      if (field === 'pageId') {
        return { ...current, pageId: value, padId: '' }
      }
      return { ...current, [field]: value }
    })
  }

  function entryAssignmentLabel(entry) {
    if (!entry.pageId) return null
    const page = pageLookup.get(entry.pageId)
    if (!page) return 'Linked page missing'
    const padIndex = (page.pads || []).findIndex((pad) => pad.id === entry.padId)
    if (entry.padId && padIndex >= 0) {
      return `${page.title || 'Untitled'} · ${padLabel(page.pads[padIndex], padIndex)}`
    }
    return page.title || 'Untitled'
  }

  function submitEntry(event) {
    event.preventDefault()
    const amount = Number(form.amount)
    if (!amount || amount <= 0) return
    onChange(
      addEntry(expenses, {
        type: form.type,
        amount,
        source: form.source,
        category: form.type === 'outflow' ? form.category : 'Income',
        note: form.note,
        date: form.date,
        pageId: form.pageId || null,
        padId: form.pageId && form.padId ? form.padId : null,
      }),
    )
    setForm((current) => ({
      ...emptyForm,
      type: current.type,
      category: current.category,
      date: current.date,
      pageId: current.pageId,
      padId: current.padId,
    }))
  }

  function saveBudgets(event) {
    event.preventDefault()
    const next = updateBudgets(expenses, {
      day: budgetForm.day === '' ? null : Number(budgetForm.day),
      month: budgetForm.month === '' ? null : Number(budgetForm.month),
      year: budgetForm.year === '' ? null : Number(budgetForm.year),
    })
    onChange(next)
    setBudgetForm({
      day: next.budgets.day ?? '',
      month: next.budgets.month ?? '',
      year: next.budgets.year ?? '',
    })
  }

  function confirmDelete() {
    if (!pendingDelete) return
    onChange(removeEntry(expenses, pendingDelete.id))
    setPendingDelete(null)
  }

  return (
    <section className="expenses-hub" aria-label="Expense tracker">
      <header className="expenses-hero">
        <h2>Money</h2>
        <p>Track inflow and outflow, watch income growth, and keep day / month / year limits in check.</p>
      </header>

      <div className="expenses-overview">
        <article className="expense-stat">
          <span>This month in</span>
          <strong>{money(overview.month.inflow)}</strong>
          <em className={overview.month.incomeGrowth.delta >= 0 ? 'up' : 'down'}>
            {growthLabel(
              {
                amount: overview.month.inflow,
                previous: overview.month.previousInflow,
                ...overview.month.incomeGrowth,
              },
              overview.currency,
            )}{' '}
            vs last month
          </em>
        </article>
        <article className="expense-stat">
          <span>This month out</span>
          <strong>{money(overview.month.outflow)}</strong>
          <em>Net {money(overview.month.net)}</em>
        </article>
        <article className="expense-stat">
          <span>This year in</span>
          <strong>{money(overview.year.inflow)}</strong>
          <em className={overview.year.incomeGrowth.delta >= 0 ? 'up' : 'down'}>
            {growthLabel(
              {
                amount: overview.year.inflow,
                previous: overview.year.previousInflow,
                ...overview.year.incomeGrowth,
              },
              overview.currency,
            )}{' '}
            vs last year
          </em>
        </article>
      </div>

      <div className="expenses-grid">
        <section className="expense-panel" aria-label="Income sources">
          <div className="expense-panel-head">
            <h3>Income sources</h3>
            <span>{overview.periods.labelMonth}</span>
          </div>
          {overview.incomeSources.length ? (
            <ul className="expense-breakdown">
              {overview.incomeSources.map((item) => (
                <li key={item.name}>
                  <div>
                    <strong>{item.name || 'Unspecified'}</strong>
                    <span className={item.delta >= 0 ? 'up' : 'down'}>{growthLabel(item, overview.currency)}</span>
                  </div>
                  <em>{money(item.amount)}</em>
                </li>
              ))}
            </ul>
          ) : (
            <p className="expense-empty">No inflow logged this month yet.</p>
          )}
        </section>

        <section className="expense-panel" aria-label="Spending categories">
          <div className="expense-panel-head">
            <h3>Spent on</h3>
            <span>{overview.periods.labelMonth}</span>
          </div>
          {overview.spendByCategory.length ? (
            <ul className="expense-breakdown">
              {overview.spendByCategory.map((item) => (
                <li key={item.name}>
                  <div>
                    <strong>{item.name}</strong>
                    <span>
                      {overview.month.outflow
                        ? `${Math.round((item.amount / overview.month.outflow) * 100)}% of outflow`
                        : ''}
                    </span>
                  </div>
                  <em>{money(item.amount)}</em>
                </li>
              ))}
            </ul>
          ) : (
            <p className="expense-empty">No outflow logged this month yet.</p>
          )}
        </section>
      </div>

      <section className="expense-panel" aria-label="Budget limits">
        <div className="expense-panel-head">
          <h3>Budgets & limits</h3>
          <span>Spending caps</span>
        </div>
        <div className="budget-meters">
          {['day', 'month', 'year'].map((key) => {
            const budget = overview.budgets[key]
            const width = budget.limit == null ? 0 : Math.min(100, budget.percent || 0)
            return (
              <div key={key} className={`budget-meter ${budget.over ? 'is-over' : ''}`}>
                <div className="budget-meter-head">
                  <strong>{budget.label}</strong>
                  <span>
                    {budget.limit == null
                      ? `${money(budget.spent)} spent · no limit`
                      : `${money(budget.spent)} / ${money(budget.limit)}`}
                  </span>
                </div>
                <div className="progress-track" aria-hidden="true">
                  <span style={{ width: `${width}%` }} />
                </div>
                {budget.limit != null ? (
                  <em>{budget.over ? `${money(Math.abs(budget.remaining))} over` : `${money(budget.remaining)} left`}</em>
                ) : null}
              </div>
            )
          })}
        </div>
        <form className="budget-form" onSubmit={saveBudgets}>
          <label>
            <span>Daily limit</span>
            <input
              type="number"
              min="0"
              step="0.01"
              value={budgetForm.day}
              placeholder="None"
              onChange={(event) => setBudgetForm((current) => ({ ...current, day: event.target.value }))}
            />
          </label>
          <label>
            <span>Monthly limit</span>
            <input
              type="number"
              min="0"
              step="0.01"
              value={budgetForm.month}
              placeholder="None"
              onChange={(event) => setBudgetForm((current) => ({ ...current, month: event.target.value }))}
            />
          </label>
          <label>
            <span>Yearly limit</span>
            <input
              type="number"
              min="0"
              step="0.01"
              value={budgetForm.year}
              placeholder="None"
              onChange={(event) => setBudgetForm((current) => ({ ...current, year: event.target.value }))}
            />
          </label>
          <button type="submit" className="primary">
            Save limits
          </button>
        </form>
      </section>

      <section className="expense-panel" aria-label="Add money entry">
        <div className="expense-panel-head">
          <h3>Add entry</h3>
          <span>Inflow or outflow</span>
        </div>
        <form className="expense-form" onSubmit={submitEntry}>
          <div className="pad-mode-switch" role="tablist" aria-label="Entry type">
            <button
              type="button"
              role="tab"
              className={form.type === 'outflow' ? 'on' : ''}
              aria-selected={form.type === 'outflow'}
              onClick={() => patchForm('type', 'outflow')}
            >
              Outflow
            </button>
            <button
              type="button"
              role="tab"
              className={form.type === 'inflow' ? 'on' : ''}
              aria-selected={form.type === 'inflow'}
              onClick={() => patchForm('type', 'inflow')}
            >
              Inflow
            </button>
          </div>
          <label>
            <span>Amount</span>
            <input
              type="number"
              min="0.01"
              step="0.01"
              required
              value={form.amount}
              onChange={(event) => patchForm('amount', event.target.value)}
            />
          </label>
          <label>
            <span>{form.type === 'inflow' ? 'Source' : 'Paid to / for'}</span>
            <input
              value={form.source}
              placeholder={form.type === 'inflow' ? 'Salary, client, gift…' : 'Store, person, bill…'}
              onChange={(event) => patchForm('source', event.target.value)}
            />
          </label>
          {form.type === 'outflow' ? (
            <label>
              <span>Category</span>
              <select value={form.category} onChange={(event) => patchForm('category', event.target.value)}>
                {expenses.categories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <label>
            <span>Date</span>
            <input type="date" required value={form.date} onChange={(event) => patchForm('date', event.target.value)} />
          </label>
          <label>
            <span>Page</span>
            <select value={form.pageId} onChange={(event) => patchForm('pageId', event.target.value)}>
              <option value="">No page</option>
              {pages.map((page) => (
                <option key={page.id} value={page.id}>
                  {page.title || 'Untitled'}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Pad</span>
            <select
              value={form.padId}
              disabled={!form.pageId}
              onChange={(event) => patchForm('padId', event.target.value)}
            >
              <option value="">Whole page</option>
              {pagePads.map((pad, index) => (
                <option key={pad.id} value={pad.id}>
                  {padLabel(pad, index)}
                </option>
              ))}
            </select>
          </label>
          <label className="expense-note">
            <span>Note</span>
            <input
              value={form.note}
              placeholder="Optional detail"
              onChange={(event) => patchForm('note', event.target.value)}
            />
          </label>
          <button type="submit" className="primary">
            {form.type === 'inflow' ? 'Add inflow' : 'Add outflow'}
          </button>
        </form>
      </section>

      <section className="expense-panel" aria-label="Recent entries">
        <div className="expense-panel-head">
          <h3>Ledger</h3>
          <span>{overview.recent.length} entries</span>
        </div>
        {overview.recent.length ? (
          <ul className="expense-ledger">
            {overview.recent.slice(0, 40).map((entry) => (
              <li key={entry.id} className={entry.type}>
                <div>
                  <strong>
                    {entry.type === 'inflow' ? '+' : '−'}
                    {money(entry.amount)}
                  </strong>
                  <span>
                    {entry.type === 'inflow' ? entry.source || 'Inflow' : entry.category}
                    {entry.source && entry.type === 'outflow' ? ` · ${entry.source}` : ''}
                    {entry.note ? ` · ${entry.note}` : ''}
                    {entryAssignmentLabel(entry) ? ` · ${entryAssignmentLabel(entry)}` : ''}
                  </span>
                </div>
                <div className="expense-ledger-meta">
                  <time dateTime={entry.date}>{entry.date}</time>
                  <button type="button" className="delete" onClick={() => setPendingDelete(entry)}>
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="expense-empty">Your ledger is empty. Add an inflow or outflow to start.</p>
        )}
      </section>

      {pendingDelete ? (
        <div
          className="confirm-backdrop"
          role="presentation"
          onClick={() => setPendingDelete(null)}
          onKeyDown={(event) => {
            if (event.key === 'Escape') setPendingDelete(null)
          }}
        >
          <div
            className="confirm-dialog"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-expense-title"
            aria-describedby="delete-expense-desc"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 id="delete-expense-title">Delete entry?</h2>
            <p id="delete-expense-desc">
              {pendingDelete.type === 'inflow' ? 'Inflow' : 'Outflow'} of {money(pendingDelete.amount)} will be
              removed.
            </p>
            <div className="confirm-actions">
              <button type="button" className="ghost" onClick={() => setPendingDelete(null)}>
                Cancel
              </button>
              <button type="button" className="confirm-danger" onClick={confirmDelete}>
                Delete
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  )
}
