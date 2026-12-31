// The header search hands its term to the Owners page in memory only: it may be a NIC or phone
// number, so it must not reach the address, the history or storage.
let pending = '';

export const passOwnerSearch = (term: string) => {
  pending = term;
};
export const peekOwnerSearch = () => pending;
export const clearOwnerSearch = () => {
  pending = '';
};
