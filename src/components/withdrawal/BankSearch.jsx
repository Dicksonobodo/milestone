import { useEffect, useId, useRef, useState } from "react";
import { BANKS } from "../../data/banks";
import {
  enableManualBankEntry,
  filterBankResults,
  selectBankDetails,
} from "../../utils/bankDirectoryData";

const BankSearch = ({
  details,
  onBankSelect,
  onManualEntry,
  onChangeSelection,
  onSearchDirectory,
}) => {
  const componentRef = useRef(null);
  const inputRef = useRef(null);
  const optionRefs = useRef([]);
  const resultsId = useId();
  const [query, setQuery] = useState(details.selectedBank?.name || details.bankName || "");
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const results = filterBankResults(BANKS, query);

  useEffect(() => {
    if (!isOpen) return undefined;

    const handlePointerDown = (event) => {
      if (!componentRef.current?.contains(event.target)) setIsOpen(false);
    };

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [isOpen]);

  const focusOption = (index) => {
    if (!results.length) return;
    const wrappedIndex = (index + results.length) % results.length;
    setActiveIndex(wrappedIndex);
    if (isOpen) {
      optionRefs.current[wrappedIndex]?.focus();
    } else {
      requestAnimationFrame(() => optionRefs.current[wrappedIndex]?.focus());
    }
  };

  const handleSelect = (bank) => {
    onBankSelect(selectBankDetails(details, bank));
    setQuery(bank.name);
    setIsOpen(false);
    setActiveIndex(-1);
  };

  const handleChangeSelection = () => {
    onChangeSelection({ ...details, selectedBank: null, manualEntry: false });
    setQuery(details.selectedBank?.name || details.bankName || "");
    setActiveIndex(-1);
    setIsOpen(true);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const handleManualEntry = () => {
    onManualEntry(enableManualBankEntry(details));
    setIsOpen(false);
    setActiveIndex(-1);
  };

  const handleSearchDirectory = () => {
    onSearchDirectory({ ...details, selectedBank: null, manualEntry: false });
    setQuery(details.bankName || "");
    setActiveIndex(-1);
    setIsOpen(true);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  if (details.manualEntry) {
    return (
      <div className="bank-search" ref={componentRef}>
        <div className="bank-search__manual">
          <div>
            <strong>La tua banca non è nell&apos;elenco?</strong>
            <span>Inserisci i dati manualmente.</span>
          </div>
          <button type="button" onClick={handleSearchDirectory}>Cerca tra le banche</button>
        </div>
      </div>
    );
  }

  if (details.selectedBank) {
    const { selectedBank } = details;
    return (
      <div className="bank-search" ref={componentRef}>
        <span className="bank-search__label">Banca</span>
        <div className="bank-search__selected">
          <span className="bank-search__selected-info">
            <strong>{selectedBank.flag} {selectedBank.name}</strong>
            <span>{selectedBank.country} · {selectedBank.swiftCode}</span>
          </span>
          <button type="button" onClick={handleChangeSelection}>Cambia</button>
        </div>
      </div>
    );
  }

  return (
    <div className="bank-search" ref={componentRef}>
      <label className="withdrawal-detail-field" htmlFor={`${resultsId}-input`}>
        <span>Banca</span>
        <input
          id={`${resultsId}-input`}
          ref={inputRef}
          type="search"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={isOpen}
          aria-controls={resultsId}
          aria-activedescendant={activeIndex >= 0 ? `${resultsId}-option-${activeIndex}` : undefined}
          autoComplete="off"
          placeholder="Cerca banca, paese o codice SWIFT/BIC"
          value={query}
          onFocus={() => setIsOpen(true)}
          onChange={(event) => {
            setQuery(event.target.value);
            setActiveIndex(-1);
            setIsOpen(true);
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              if (!isOpen) setIsOpen(true);
              focusOption(activeIndex < 0 ? 0 : activeIndex + 1);
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              if (!isOpen) setIsOpen(true);
              focusOption(activeIndex < 0 ? results.length - 1 : activeIndex - 1);
            } else if (event.key === "Escape") {
              setIsOpen(false);
              setActiveIndex(-1);
              inputRef.current?.focus();
            } else if (event.key === "Enter" && activeIndex >= 0 && results[activeIndex]) {
              event.preventDefault();
              handleSelect(results[activeIndex]);
            }
          }}
        />
      </label>

      <div
        className="bank-search__results"
        id={resultsId}
        role="listbox"
        aria-label="Risultati banca"
        hidden={!isOpen}
      >
          {results.length ? results.map((bank, index) => (
            <button
              type="button"
              id={`${resultsId}-option-${index}`}
              key={`${bank.country}-${bank.swiftCode}`}
              ref={(element) => { optionRefs.current[index] = element; }}
              className="bank-search__option"
              role="option"
              aria-selected={activeIndex === index}
              tabIndex={0}
              onFocus={() => setActiveIndex(index)}
              onKeyDown={(event) => {
                if (event.key === "ArrowDown") {
                  event.preventDefault();
                  focusOption(index + 1);
                } else if (event.key === "ArrowUp") {
                  event.preventDefault();
                  focusOption(index - 1);
                } else if (event.key === "Escape") {
                  event.preventDefault();
                  setIsOpen(false);
                  setActiveIndex(-1);
                  inputRef.current?.focus();
                }
              }}
              onClick={() => handleSelect(bank)}
            >
              <strong>{bank.flag} {bank.name}</strong>
              <span>{bank.country} · {bank.swiftCode}</span>
            </button>
          )) : (
            <p className="bank-search__empty" role="status">
              Nessuna banca corrisponde a &quot;{query.trim()}&quot;.
            </p>
          )}
      </div>

      <button type="button" className="bank-search__manual-link" onClick={handleManualEntry}>
        La mia banca non è nell&apos;elenco — inserisci i dati manualmente
      </button>
    </div>
  );
};

export default BankSearch;
