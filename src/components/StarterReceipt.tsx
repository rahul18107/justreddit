"use client";

import { useEffect, useRef } from "react";
import { packs } from "@/lib/launch";
import "./StarterReceipt.css";

export function StarterReceipt() {
  const printerRef = useRef<HTMLElement>(null);
  const { name, placements, price } = packs.starter;

  useEffect(() => {
    const printer = printerRef.current;
    if (!printer || !("IntersectionObserver" in window)) return;

    printer.dataset.state = "waiting";
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        printer.dataset.state = "printing";
        observer.disconnect();
      },
      { threshold: 0.4 },
    );
    observer.observe(printer);

    return () => observer.disconnect();
  }, []);

  return (
    <figure
      ref={printerRef}
      className="starter-printer"
      aria-label={`Illustrative ${name} checkout for ${placements} placements, $${price}`}
    >
      <div className="starter-printer-slot" aria-hidden="true" />
      <div className="starter-printer-output">
        <div className="starter-receipt">
          <header className="starter-receipt-header">
            <span>PaidReply</span>
            <span>Starter pack</span>
          </header>
          <div className="starter-receipt-item">
            <div>
              <p>{name}</p>
              <p>{placements} placements</p>
            </div>
            <strong>${price}</strong>
          </div>
          <div className="starter-receipt-total">
            <span>Total</span>
            <strong>${price}</strong>
          </div>
          <div className="starter-receipt-pay" aria-hidden="true">Pay ${price}</div>
          <footer className="starter-receipt-footer">
            <div className="starter-receipt-barcode" aria-hidden="true" />
            <p>Good conversations start here.</p>
          </footer>
        </div>
      </div>
    </figure>
  );
}
