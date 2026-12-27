// Mood/theme chapters (Dec 27, 2026 recategorization). Places live on
// each photo's location field. Assignment was made by looking at every
// photograph; order within a chapter is curated, first photo is cover.
// Backup / revert map: recategorize-backup-2026-12-27.json
export const THEME_SECTIONS=[
 {id:"coastlines",title:"Coastlines",subtitle:"Where the land gives up and the water takes over.",sort:0},
 {id:"mountains-altitude",title:"Mountains & Altitude",subtitle:"Thin air, old stone, long views.",sort:1},
 {id:"cities",title:"Cities",subtitle:"Streets, stone, and other people's architecture.",sort:2},
 {id:"golden-hour",title:"Golden Hour",subtitle:"The last good light, wherever I found it.",sort:3},
 {id:"people-moments",title:"People & Moments",subtitle:"Faces I was lucky to be near.",sort:4},
 {id:"details",title:"Details",subtitle:"Small things, looked at closely.",sort:5},
];
export const THEME_ASSIGN:Record<string,string[]>={
 "coastlines":["wix-hawaii-1","wix-socal-1","wix-italy-22","wix-socal-3","wix-hawaii-2","wix-miscellaneous-2","wix-italy-20","wix-socal-7","wix-hawaii-3","wix-italy-21","wix-japan-1","wix-socal-14","wix-hawaii-7","wix-florida-7","wix-socal-22","wix-hawaii-5","wix-socal-16","wix-socal-17","wix-socal-18","wix-socal-19","wix-socal-20"],
 "mountains-altitude":["wix-machu-picchu-1","wix-machu-picchu-5","wix-italy-8","wix-machu-picchu-7","wix-italy-2","wix-peru-8","wix-machu-picchu-4","wix-italy-1","wix-italy-11","wix-peru-7","wix-italy-5","wix-italy-3","wix-italy-4","wix-italy-6","wix-italy-9","wix-italy-12","wix-belize-7","wix-miscellaneous-1"],
 "cities":["wix-france-9","wix-japan-6","wix-italy-19","wix-france-3","wix-japan-5","wix-italy-15","wix-france-4","wix-florida-13","wix-italy-16","wix-france-5","wix-miscellaneous-9","wix-italy-17","wix-france-1","wix-japan-2","wix-florida-3","wix-italy-18","wix-france-11","wix-florida-14","wix-france-12","wix-japan-4","wix-italy-14","wix-florida-1","wix-france-7","wix-miscellaneous-3","wix-florida-2","wix-france-2","wix-belize-6","wix-florida-4","wix-france-6","wix-miscellaneous-6","wix-florida-12","wix-socal-25"],
 "golden-hour":["wix-socal-5","wix-socal-2","wix-machu-picchu-3","wix-socal-4","wix-italy-10","wix-socal-23","wix-socal-24","wix-italy-7","wix-florida-10","wix-socal-8","wix-socal-12","wix-socal-9","wix-socal-11","wix-socal-10"],
 "people-moments":["wix-socal-6","wix-peru-5","wix-jamaica-2","wix-peru-1","wix-jamaica-1","wix-peru-3","wix-jamaica-4","wix-peru-2","wix-jamaica-5","wix-belize-2","wix-peru-4","wix-jamaica-3","wix-peru-6","wix-jamaica-6","wix-peru-9","wix-jamaica-7","wix-miscellaneous-8"],
 "details":["wix-belize-1","wix-belize-4","wix-hawaii-4","wix-socal-15","wix-belize-3","wix-miscellaneous-4","wix-france-8","wix-belize-5","wix-machu-picchu-6","wix-florida-5","wix-italy-13","wix-hawaii-6","wix-japan-3","wix-machu-picchu-2","wix-miscellaneous-5","wix-florida-9","wix-miscellaneous-7","wix-florida-6","wix-florida-8","wix-florida-11","wix-socal-13","wix-socal-21","wix-france-10"],
};
// More specific place tags than the old chapter name, from captions.
export const PLACE_OVERRIDES:Record<string,string>={
 "wix-japan-6":"Dotonbori, Japan","wix-italy-15":"Lucca, Italy",
 "wix-france-3":"Paris, France","wix-france-9":"Paris, France",
};
