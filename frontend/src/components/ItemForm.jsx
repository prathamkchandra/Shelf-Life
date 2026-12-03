import { useState } from 'react';
import { createItem } from '../api/itemsApi.js';
import { CATEGORIES, UNITS } from '../constants.js';
import { defaultExpiryDate } from '../utils/format.js';
import { AlertIcon, PlusIcon } from './icons.jsx';

const initialForm = () => ({
  name: '',
  category: 'Other',
  quantity: '1',
  unit: 'pcs',
  expiryDate: defaultExpiryDate(7),
});

function validate(form) {
  const errors = {};
  const name = form.name.trim();
  const quantity = Number(form.quantity);

  if (!name) {
    errors.name = 'Give this item a name.';
  } else if (name.length > 80) {
    errors.name = 'Name cannot exceed 80 characters.';
  }

  if (!form.quantity.trim() || !Number.isFinite(quantity) || quantity < 1) {
    errors.quantity = 'Quantity must be at least 1.';
  } else if (!Number.isInteger(quantity)) {
    errors.quantity = 'Use a whole number for quantity.';
  }

  if (!form.expiryDate) {
    errors.expiryDate = 'Choose an expiry date.';
  }

  return errors;
}

function Spinner() {
  return (
    <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export default function ItemForm({ onCreated, nameInputRef }) {
  const [form, setForm] = useState(initialForm);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function updateField(field, value) {
    setForm((previous) => ({ ...previous, [field]: value }));
    setErrors((previous) => {
      if (!previous[field]) return previous;
      const next = { ...previous };
      delete next[field];
      return next;
    });
    setServerError('');
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const nextErrors = validate(form);
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    setServerError('');

    try {
      const created = await createItem({
        name: form.name.trim(),
        category: form.category,
        quantity: Number(form.quantity),
        unit: form.unit.trim() || 'pcs',
        expiryDate: form.expiryDate,
      });
      setForm(initialForm());
      setErrors({});
      onCreated?.(created);
    } catch (error) {
      const fieldErrors = {};
      for (const detail of error.details ?? []) {
        if (detail?.field) fieldErrors[detail.field] = detail.message;
      }
      if (Object.keys(fieldErrors).length > 0) setErrors(fieldErrors);
      setServerError(error.message || 'Could not add this item. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  const inputBase =
    'h-10 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 shadow-sm transition focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500';
  const labelBase = 'mb-1.5 block text-xs font-medium text-slate-600';
  const errorClass = 'mt-1.5 text-xs text-red-600';

  return (
    <section
      id="add-item-card"
      className="scroll-mt-24 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
      aria-labelledby="add-item-heading"
    >
      <div className="mb-5">
        <h2 id="add-item-heading" className="text-lg font-semibold text-slate-900">
          Add Pantry Item
        </h2>
        <p className="mt-1 text-sm text-slate-500">Log what you brought home so you can track it before it expires.</p>
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label htmlFor="item-name" className={labelBase}>Item name</label>
          <input
            ref={nameInputRef}
            id="item-name"
            name="name"
            type="text"
            className={`${inputBase} ${errors.name ? 'border-red-300 focus:border-red-500 focus:ring-red-500' : ''}`}
            placeholder="e.g. Greek yogurt"
            value={form.name}
            onChange={(event) => updateField('name', event.target.value)}
            maxLength={80}
            autoComplete="off"
            required
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? 'item-name-error' : undefined}
          />
          {errors.name && <p id="item-name-error" className={errorClass}>{errors.name}</p>}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="min-w-0">
            <label htmlFor="item-category" className={labelBase}>Category</label>
            <select
              id="item-category"
              name="category"
              className={inputBase}
              value={form.category}
              onChange={(event) => updateField('category', event.target.value)}
            >
              {CATEGORIES.map((category) => (
                <option key={category} value={category}>{category}</option>
              ))}
            </select>
          </div>

          <div className="min-w-0">
            <label htmlFor="item-expiry" className={labelBase}>Expiry date</label>
            <input
              id="item-expiry"
              name="expiryDate"
              type="date"
              className={`${inputBase} ${errors.expiryDate ? 'border-red-300 focus:border-red-500 focus:ring-red-500' : ''}`}
              value={form.expiryDate}
              onChange={(event) => updateField('expiryDate', event.target.value)}
              required
              aria-invalid={Boolean(errors.expiryDate)}
              aria-describedby={errors.expiryDate ? 'item-expiry-error' : undefined}
            />
            {errors.expiryDate && <p id="item-expiry-error" className={errorClass}>{errors.expiryDate}</p>}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="min-w-0">
            <label htmlFor="item-quantity" className={labelBase}>Quantity</label>
            <input
              id="item-quantity"
              name="quantity"
              type="number"
              min="1"
              step="1"
              inputMode="numeric"
              className={`${inputBase} ${errors.quantity ? 'border-red-300 focus:border-red-500 focus:ring-red-500' : ''}`}
              value={form.quantity}
              onChange={(event) => updateField('quantity', event.target.value)}
              required
              aria-invalid={Boolean(errors.quantity)}
              aria-describedby={errors.quantity ? 'item-quantity-error' : undefined}
            />
            {errors.quantity && <p id="item-quantity-error" className={errorClass}>{errors.quantity}</p>}
          </div>

          <div className="min-w-0">
            <label htmlFor="item-unit" className={labelBase}>Unit</label>
            <input
              id="item-unit"
              name="unit"
              type="text"
              className={inputBase}
              list="unit-options"
              placeholder="pcs"
              value={form.unit}
              onChange={(event) => updateField('unit', event.target.value)}
              maxLength={20}
              autoComplete="off"
            />
            <datalist id="unit-options">
              {UNITS.map((unit) => <option key={unit} value={unit} />)}
            </datalist>
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {submitting ? <Spinner /> : <PlusIcon className="h-4 w-4" />}
          {submitting ? 'Adding item…' : 'Add item'}
        </button>

        {serverError && (
          <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700">
            <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{serverError}</span>
          </div>
        )}
      </form>
    </section>
  );
}
