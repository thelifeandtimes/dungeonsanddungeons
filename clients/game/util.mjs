export function requireRule(condition,message) {if(!condition)throw new Error(message);}
export const clone = value => structuredClone(value);
export const clamp = (value,min,max) => Math.max(min,Math.min(max,value));
export const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
export function hash(...values) {
 let n=2166136261;for(const char of values.join(':'))n=Math.imul(n^char.charCodeAt(0),16777619);
 return (n>>>0)/4294967296;
}
export function random(state) {let x=state.seed>>>0;x^=x<<13;x^=x>>>17;x^=x<<5;state.seed=x>>>0;return state.seed/4294967296;}
export function id(state,prefix) {state.nextId++;return `${prefix}-${state.nextId}`;}
export function safeName(value,max=40) {return String(value??'').trim().replace(/[\x00-\x1f<>]/g,'').slice(0,max);}
export function finite(value,min,max,label='Value') {requireRule(Number.isFinite(value)&&value>=min&&value<=max,`${label} is out of bounds`);return value;}
export function integer(value,min,max,label='Value') {finite(value,min,max,label);requireRule(Number.isInteger(value),`${label} must be an integer`);return value;}
