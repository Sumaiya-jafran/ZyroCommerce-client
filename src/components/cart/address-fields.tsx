'use client';

import { Label } from '@/components/ui/label';
import type { Locations } from '@/lib/cart/types';

export interface LocationChoice {
  divisionId: string;
  districtId: string;
  upazilaId: string;
}

const label = (place: { name: string; bnName: string | null }) =>
  place.bnName ? `${place.name} (${place.bnName})` : place.name;

const selectClass =
  'border-input h-11 w-full rounded-md border bg-transparent px-2 text-base sm:text-sm';

/** Division, then district, then upazila or thana (city corporations listed first). */
export function LocationFields({
  locations,
  value,
  onChange,
  disabled = false,
  look = 'admin',
  invalid = false,
}: {
  locations: Locations;
  value: LocationChoice;
  onChange: (value: LocationChoice) => void;
  disabled?: boolean;
  /** "store" uses the storefront design's fields (checkout); "admin" the admin panel's. */
  look?: 'admin' | 'store';
  /** Marks the empty selects as needing an answer (store look). */
  invalid?: boolean;
}) {
  const districts = locations.districts.filter((d) => String(d.divisionId) === value.divisionId);
  const upazilas = locations.upazilas.filter((u) => String(u.districtId) === value.districtId);
  if (look === 'store') {
    const bad = (v: string) => (invalid && v === '' ? true : undefined);
    return (
      <div className="grid3">
        <label className="fld2">
          Division
          <select
            disabled={disabled}
            aria-invalid={bad(value.divisionId)}
            value={value.divisionId}
            onChange={(e) => {
              onChange({ divisionId: e.target.value, districtId: '', upazilaId: '' });
            }}
          >
            <option value="">Select</option>
            {locations.divisions.map((d) => (
              <option key={d.id} value={String(d.id)}>
                {label(d)}
              </option>
            ))}
          </select>
        </label>
        <label className="fld2">
          District
          <select
            disabled={disabled || value.divisionId === ''}
            aria-invalid={bad(value.districtId)}
            value={value.districtId}
            onChange={(e) => {
              onChange({ ...value, districtId: e.target.value, upazilaId: '' });
            }}
          >
            <option value="">Select</option>
            {districts.map((d) => (
              <option key={d.id} value={String(d.id)}>
                {label(d)}
              </option>
            ))}
          </select>
        </label>
        <label className="fld2">
          Upazila or thana
          <select
            disabled={disabled || value.districtId === ''}
            aria-invalid={bad(value.upazilaId)}
            value={value.upazilaId}
            onChange={(e) => {
              onChange({ ...value, upazilaId: e.target.value });
            }}
          >
            <option value="">Select</option>
            {upazilas.map((u) => (
              <option key={u.id} value={String(u.id)}>
                {label(u)}
              </option>
            ))}
          </select>
        </label>
      </div>
    );
  }
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="division">Division</Label>
        <select
          id="division"
          required
          disabled={disabled}
          className={selectClass}
          value={value.divisionId}
          onChange={(e) => {
            onChange({ divisionId: e.target.value, districtId: '', upazilaId: '' });
          }}
        >
          <option value="">Choose…</option>
          {locations.divisions.map((d) => (
            <option key={d.id} value={String(d.id)}>
              {label(d)}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="district">District</Label>
        <select
          id="district"
          required
          disabled={disabled || value.divisionId === ''}
          className={selectClass}
          value={value.districtId}
          onChange={(e) => {
            onChange({ ...value, districtId: e.target.value, upazilaId: '' });
          }}
        >
          <option value="">Choose…</option>
          {districts.map((d) => (
            <option key={d.id} value={String(d.id)}>
              {label(d)}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="upazila">Upazila or thana</Label>
        <select
          id="upazila"
          required
          disabled={disabled || value.districtId === ''}
          className={selectClass}
          value={value.upazilaId}
          onChange={(e) => {
            onChange({ ...value, upazilaId: e.target.value });
          }}
        >
          <option value="">Choose…</option>
          {upazilas.map((u) => (
            <option key={u.id} value={String(u.id)}>
              {label(u)}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
