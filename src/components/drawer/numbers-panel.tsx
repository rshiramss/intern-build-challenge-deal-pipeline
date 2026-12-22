"use client";

import type { DealRow } from "@/db/schema";
import { formatMoney } from "@/domain/format";
import { ASSUMED_FEE, getMaxAllowableOffer, getSpread, MAO_ARV_RATIO } from "@/domain/money";
import { isActiveStage } from "@/domain/stages";
import { updateNumbersAction } from "@/server/actions";
import { ActionForm, Field } from "./action-form";

export function NumbersPanel({ deal, viewerId }: { deal: DealRow; viewerId: string }) {
  const spread = getSpread(deal);
  const figures = [
    { label: "List price", amount: deal.listPrice },
    { label: "Offer", amount: deal.offerPrice },
    { label: "Expected exit", amount: deal.expectedExitPrice },
    { label: "Est. spread", amount: spread },
    { label: "ARV (estimate)", amount: deal.arvEstimate },
    { label: "Repairs (estimate)", amount: deal.repairEstimate },
  ];
  return (
    <>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
        {figures.map(({ label, amount }) => (
          <div key={label}>
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="font-bold">{amount === null ? "Not set" : formatMoney(amount)}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-sm text-muted">
        <strong className="text-ink">
          Maximum offer: about {formatMoney(getMaxAllowableOffer(deal))}.
        </strong>{" "}
        That is {MAO_ARV_RATIO * 100}% of ARV, less repairs and an assumed{" "}
        {formatMoney(ASSUMED_FEE)} fee. ARV and repairs are estimates, so treat this as a guide.
      </p>
      {isActiveStage(deal.stage) && (
        <details className="mt-2">
          <summary className="py-2 text-sm font-semibold text-action">Edit numbers</summary>
          <div className="pt-2">
            <ActionForm
              action={updateNumbersAction}
              dealId={deal.id}
              viewerId={viewerId}
              expectedVersion={deal.updatedAt.toISOString()}
              submitLabel="Save numbers"
            >
              <div className="grid grid-cols-2 gap-3">
                <PriceInput name="offerPrice" label="Offer ($)" amount={deal.offerPrice} />
                <PriceInput
                  name="expectedExitPrice"
                  label="Expected exit ($)"
                  amount={deal.expectedExitPrice}
                />
                <PriceInput
                  name="arvEstimate"
                  label="ARV estimate ($)"
                  amount={deal.arvEstimate}
                  isRequired
                />
                <PriceInput
                  name="repairEstimate"
                  label="Repair estimate ($)"
                  amount={deal.repairEstimate}
                  isRequired
                />
              </div>
            </ActionForm>
          </div>
        </details>
      )}
    </>
  );
}

interface PriceInputProps {
  name: string;
  label: string;
  amount: number | null;
  isRequired?: boolean;
}

function PriceInput({ name, label, amount, isRequired = false }: PriceInputProps) {
  return (
    <Field label={label}>
      <input
        name={name}
        type="number"
        inputMode="numeric"
        min={0}
        required={isRequired}
        defaultValue={amount ?? undefined}
        className="field"
      />
    </Field>
  );
}
