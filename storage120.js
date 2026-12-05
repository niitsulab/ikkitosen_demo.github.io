// Browser storage is optional. Workspace state is saved by the local server.
const fallback = new Map();
export const preferences120 = {
 getItem(key){try{return globalThis.localStorage.getItem(key)??fallback.get(key)??null;}catch{return fallback.get(key)??null;}},
 setItem(key,value){fallback.set(key,String(value));try{globalThis.localStorage.setItem(key,String(value));}catch{}},
 removeItem(key){fallback.delete(key);try{globalThis.localStorage.removeItem(key);}catch{}}
};
