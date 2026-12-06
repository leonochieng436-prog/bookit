"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { MPESA_TILL_NUMBER } from "@/lib/subscription-plans";

export default function MpesaPaymentDialog() {
  const [open, setOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (open && dialog && !dialog.open) dialog.showModal();
  }, [open]);

  return (
    <>
      <button
        type="button"
        className="mpesa-instructions-trigger"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls="mpesa-payment-dialog"
        onClick={() => setOpen(true)}
      >
        View M-Pesa payment steps
      </button>

      <dialog
        ref={dialogRef}
        id="mpesa-payment-dialog"
        className="mpesa-payment-dialog"
        aria-labelledby="mpesa-payment-title"
        aria-describedby="mpesa-payment-intro"
        onClose={() => setOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
      >
        <div className="mpesa-payment-dialog-content">
          <header className="mpesa-payment-dialog-header">
            <div>
              <span className="tenant-management-eyebrow">M-PESA PAYMENT</span>
              <h2 id="mpesa-payment-title">Pay by Buy Goods and Services</h2>
            </div>
            <button
              type="button"
              className="mpesa-payment-dialog-close"
              aria-label="Close M-Pesa payment instructions"
              onClick={() => dialogRef.current?.close()}
            >
              <X size={18} aria-hidden="true" />
            </button>
          </header>

          <p id="mpesa-payment-intro" className="mpesa-payment-dialog-intro">
            Use M-Pesa to pay for the plan and billing period you selected.
          </p>

          <div className="mpesa-till-number">
            <span>Till number</span>
            <strong>{MPESA_TILL_NUMBER}</strong>
          </div>

          <ol className="mpesa-payment-steps">
            <li>Open M-Pesa on your phone.</li>
            <li>Select <strong>Lipa na M-Pesa</strong>, then <strong>Buy Goods and Services</strong>.</li>
            <li>Enter the Bookit Till number <strong>{MPESA_TILL_NUMBER}</strong>.</li>
            <li>Enter the amount for your selected plan and billing period.</li>
            <li>Confirm the till number and amount in M-Pesa, then complete the payment with your PIN.</li>
            <li>Copy the M-Pesa transaction code into the payment reference field and submit it for review.</li>
          </ol>

          <p className="mpesa-payment-dialog-note">
            Never share your M-Pesa PIN or one-time code with anyone. Bookit does not process payments; a SUPER_ADMIN verifies submitted references manually.
          </p>

          <footer className="mpesa-payment-dialog-footer">
            <button
              type="button"
              className="mpesa-payment-dialog-done"
              onClick={() => dialogRef.current?.close()}
            >
              Done
            </button>
          </footer>
        </div>
      </dialog>
    </>
  );
}
