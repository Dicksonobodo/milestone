export const filterBankResults = (banks, query, limit = 8) => {
  const normalizedQuery = query.trim().toLowerCase();
  const resultLimit = Math.min(8, Math.max(0, Math.floor(limit)));
  const matches = normalizedQuery
    ? banks.filter(({ name, country, swiftCode }) =>
      [name, country, swiftCode].some((value) =>
        value.toLowerCase().includes(normalizedQuery)
      )
    )
    : banks;

  return matches.slice(0, resultLimit);
};

export const selectBankDetails = (details, bank) => ({
  ...details,
  bankName: bank.name,
  country: bank.country,
  routingCode: bank.swiftCode,
  selectedBank: {
    name: bank.name,
    country: bank.country,
    flag: bank.flag,
    swiftCode: bank.swiftCode,
  },
  manualEntry: false,
});

export const enableManualBankEntry = (details) => ({
  ...details,
  selectedBank: null,
  manualEntry: true,
});
