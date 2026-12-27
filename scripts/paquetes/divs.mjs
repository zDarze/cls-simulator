// Nombre de la copa nacional y de cada división en el juego: [nombre del nivel, nombres de los grupos o null = Grupo 1, 2, 3]
const Z=['Zona A','Zona B'],L=[...'ABCDEFGHIJ'].map(x=>'Grupo '+x);
export const D={
AR:['Copa Argentina',['Primera División'],['Primera Nacional',Z]], BR:['Copa do Brasil',['Série A'],['Série B']], UY:['Copa AUF Uruguay',['Primera División'],['Segunda División']], PY:['Copa Paraguay',['Primera División'],['División Intermedia']],
CL:['Copa Chile',['Primera División'],['Liga de Ascenso']], CO:['Copa Colombia',['Primera A'],['Primera B']], EC:['Copa Ecuador',['Serie A'],['Serie B']], PE:['Copa de la Liga',['Liga 1'],['Liga 2']], BO:['Copa Bolivia',['División Profesional']], VE:['Copa Venezuela',['Liga FUTVE'],['Liga FUTVE 2',['Occidental','Oriental']]],
GB:['FA Cup',['Premier League'],['Championship'],['League One'],['League Two'],['National League'],['National League Norte y Sur',['Norte','Sur'],'National League']],
ES:['Copa del Rey',['LaLiga'],['Segunda División'],['Primera Federación'],['Segunda Federación'],['Tercera Federación']],
FR:['Coupe de France',['Ligue 1'],['Ligue 2'],['Ligue 3'],['National 1',L],['National 2',L]],
DE:['DFB-Pokal',['Bundesliga'],['2. Bundesliga'],['3. Liga'],['Regionalliga',['Nord','Nordost','West','Südwest','Bayern']],['Oberliga']],
IT:['Coppa Italia',['Serie A'],['Serie B'],['Serie C',L],['Serie D',L]],
PT:['Taça de Portugal',['Primeira Liga'],['Liga Portugal 2']], NL:['KNVB Cup',['Eredivisie'],['Eerste Divisie']], BE:['Copa de Bélgica',['Pro League'],['Challenger Pro League']], TR:['Copa de Turquía',['Süper Lig'],['1. Lig']], CZ:['Copa Checa',['Primera Liga'],['Liga Nacional']], GR:['Copa de Grecia',['Superliga'],['Superliga 2']], DK:['Copa de Dinamarca',['Superliga'],['Primera División']],
US:['US Open Cup',['MLS'],['USL Championship']], MX:['Copa MX',['Liga MX'],['Liga de Expansión']], JP:['Copa del Emperador',['J1 League'],['J2 League']], AU:['Australia Cup',['A-League']],
EG:['Copa de Egipto',['Premier League']], MA:['Copa del Trono',['Botola Pro'],['Botola Pro 2']], DZ:['Copa de Argelia',['Ligue 1'],['Ligue 2']], ZA:['Nedbank Cup',['Premiership'],['National First Division']]};
// Descensos directos cuando la tabla no los dice o mezcla puestos de repechaje. Las ligas sin descenso van en 0
export const BAJA={UY1:3,UY2:0,PY1:2,PY2:0,CO1:2,CO2:0,EC1:2,EC2:0,VE1:1,VE2:0,CZ1:1,CZ2:0,GR1:2,GR2:0,DK1:2,DK2:0,EG1:3,IT2:4,CL2:0,NL2:0,US1:0,US2:0,MX1:0,MX2:0,AU1:0};
// Técnicos que la fuente tenía mal, con dónde se comprobó
export const TEC={'Club Atlético River Plate':'Leonardo Ponzio' /* La Nación, 22/12/2026 */};
