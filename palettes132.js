/* Display-only palettes; analysis values and normalization are unchanged. */
export const palettes132={
 aurora:{name:'Aurora',stops:[[31,53,79],[89,119,172],[177,140,227],[232,214,250]]},
 ocean:{name:'Ocean',stops:[[12,36,79],[18,103,148],[54,187,199],[218,249,240]]},
 viridis:{name:'Viridis',stops:[[68,1,84],[59,82,139],[33,145,140],[94,201,98],[253,231,37]]},
 ember:{name:'Ember',stops:[[48,27,55],[145,58,90],[221,113,83],[254,215,135]]},
 gray:{name:'Gray',stops:[[35,43,53],[231,237,243]]}
};
export function paletteColor132(t,key='aurora',diverging=false){
 t=Math.max(0,Math.min(1,Number(t)||0));let stops=palettes132[key]?.stops||palettes132.aurora.stops;
 if(diverging)stops=[stops[0],[226,231,238],key==='gray'?[92,99,109]:[203,88,111]];
 const v=t*(stops.length-1),i=Math.min(stops.length-2,Math.floor(v)),f=v-i;
 return stops[i].map((c,k)=>Math.round(c*(1-f)+stops[i+1][k]*f));
}
