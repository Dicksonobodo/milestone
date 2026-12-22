import { forwardRef, useImperativeHandle, useState } from "react";

const formatCardNumber = (digits) => {
  const groups = digits.startsWith("34") || digits.startsWith("37")
    ? [4, 6, 5]
    : [4, 4, 4, 4, 3];
  const parts = [];
  let offset = 0;

  groups.forEach((size) => {
    const part = digits.slice(offset, offset + size);
    if (part) parts.push(part);
    offset += size;
  });

  return parts.join(" ");
};

const getCardBrand = (digits) => {
  if (digits.startsWith("4")) return "Visa";
  if (/^(5[1-5])/.test(digits)) return "Mastercard";

  const fourDigits = Number(digits.slice(0, 4));
  if (digits.length >= 4 && fourDigits >= 2221 && fourDigits <= 2720) return "Mastercard";
  if (digits.startsWith("34") || digits.startsWith("37")) return "American Express";
  if (digits.startsWith("6011") || digits.startsWith("65")) return "Discover";

  const threeDigits = Number(digits.slice(0, 3));
  if (digits.length >= 3 && threeDigits >= 644 && threeDigits <= 649) return "Discover";
  return "Card";
};

const formatExpiry = (digits) => {
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
};

const LiveCardPreviewForm = forwardRef(function LiveCardPreviewForm(_, ref) {
  const [cardDigits, setCardDigits] = useState("");
  const [cardholder, setCardholder] = useState("");
  const [expiryDigits, setExpiryDigits] = useState("");

  const brand = getCardBrand(cardDigits);
  const formattedNumber = formatCardNumber(cardDigits);
  const formattedExpiry = formatExpiry(expiryDigits);
  const previewNumber = formattedNumber || "•••• •••• •••• ••••";
  const previewName = cardholder.trim() || "NOME TITOLARE";
  const previewExpiry = formattedExpiry || "MM/AA";
  const endingDigits = cardDigits.slice(-4);

  useImperativeHandle(ref, () => ({
    validate() {
      if (cardDigits.length < 12) return "Inserisci un numero di carta valido.";
      if (!cardholder.trim()) return "Inserisci il nome del titolare della carta.";
      const month = Number(expiryDigits.slice(0, 2));
      if (expiryDigits.length !== 4 || month < 1 || month > 12) {
        return "Inserisci una scadenza valida nel formato MM/AA.";
      }
      return "";
    },
  }), [cardDigits, cardholder, expiryDigits]);

  return (
    <div className="live-card-form">
      <div
        className="live-card-preview"
        role="img"
        aria-label={`Carta ${brand === "Card" ? "" : brand}${endingDigits ? ` con finale ${endingDigits}` : ""}`}
      >
        <div className="live-card-preview__top">
          <span className="live-card-preview__chip" aria-hidden="true">
            <span />
          </span>
          <span className="live-card-preview__brand" key={brand}>{brand}</span>
        </div>
        <div className="live-card-preview__number" aria-hidden="true">
          {formattedNumber
            ? formattedNumber.split("").map((character, index) => (
              <span
                className={character === " " ? "live-card-preview__space" : "live-card-preview__digit"}
                key={`${index}-${character}`}
              >
                {character}
              </span>
            ))
            : <span>{previewNumber}</span>}
        </div>
        <div className="live-card-preview__bottom">
          <div className="live-card-preview__holder">
            <span className="live-card-preview__label">Titolare</span>
            <strong title={previewName}>{previewName}</strong>
          </div>
          <div className="live-card-preview__expiry">
            <span className="live-card-preview__label">Scadenza</span>
            <strong>{previewExpiry}</strong>
          </div>
        </div>
      </div>

      <div className="live-card-fields">
        <label className="withdrawal-detail-field" htmlFor="withdrawal-card-number">
          <span>Numero carta</span>
          <input
            id="withdrawal-card-number"
            type="text"
            inputMode="numeric"
            autoComplete="cc-number"
            maxLength={23}
            placeholder="1234 5678 9012 3456"
            value={formattedNumber}
            onChange={(event) => {
              setCardDigits(event.target.value.replace(/\D/g, "").slice(0, 19));
            }}
          />
        </label>
        <label className="withdrawal-detail-field" htmlFor="withdrawal-cardholder">
          <span>Nome sulla carta</span>
          <input
            id="withdrawal-cardholder"
            type="text"
            autoComplete="cc-name"
            maxLength={100}
            placeholder="Nome riportato sulla carta"
            value={cardholder}
            onChange={(event) => setCardholder(event.target.value)}
          />
        </label>
        <label className="withdrawal-detail-field" htmlFor="withdrawal-card-expiry">
          <span>Scadenza (MM/AA)</span>
          <input
            id="withdrawal-card-expiry"
            type="text"
            inputMode="numeric"
            autoComplete="cc-exp"
            maxLength={5}
            placeholder="MM/AA"
            value={formattedExpiry}
            onChange={(event) => {
              setExpiryDigits(event.target.value.replace(/\D/g, "").slice(0, 4));
            }}
          />
        </label>
      </div>
    </div>
  );
});

export default LiveCardPreviewForm;
