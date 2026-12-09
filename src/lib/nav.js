// Tiny navigation bridge so any screen can open another page.
let impl = () => {};
export const setNavigator = (fn) => { impl = fn; };
export const navigate = (id) => impl(id);
