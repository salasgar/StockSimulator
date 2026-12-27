// Empresas ficticias: sector y un topónimo inventado. Cualquier parecido con una empresa real es casualidad.
// El orden es el de los sectores de contratos.js; el primero de Finanzas es el banco cotizado.
const L = (...pares) => Object.freeze(pares.map(([nombre, simbolo]) => Object.freeze({ nombre, simbolo })));
export const NOMBRES = Object.freeze([
  L(['Semiconductores Valdelirio', 'SVAL'], ['Datos Altonubla', 'DALN'], ['Robótica Peñarrisa', 'RPEN'], ['Programas Quintafuga', 'QFUG'], ['Redes Cantagrillo', 'RCGR'],
    ['Circuitos Bajoluna', 'CBAJ'], ['Satélites Montelejo', 'SMLJ'], ['Videojuegos Trasgoverde', 'VTRG'], ['Ordenadores Vegafría', 'OVGF'], ['Pantallas Miraflojo', 'PMFJ']),
  L(['Conservas Marisombra', 'CMSB'], ['Galletas Trigalobo', 'GTRI'], ['Lácteos Pradonieve', 'LPRN'], ['Supermercados Cestallena', 'SCES'], ['Aguas Fuentetrina', 'AFTR'],
    ['Jabones Espumalta', 'JESP'], ['Harinas Molinoviejuno', 'HMOV'], ['Aceites Olivasombra', 'AOLV'], ['Pastas Tallarosa', 'PTLL'], ['Cafés Tardebuena', 'CTAR']),
  L(['Automóviles Rodavega', 'ARDV'], ['Hoteles Playatarda', 'HPLT'], ['Modas Hilandera Azul', 'MHAZ'], ['Muebles Robledoble', 'MRDB'], ['Viajes Lejanera', 'VLEJ'],
    ['Juguetes Peonzalta', 'JPZT'], ['Bicicletas Cuestarriba', 'BCUA'], ['Calzados Pasolargo', 'CPSL'], ['Cines Butacarroja', 'CBUT'], ['Relojes Tictaquera', 'RTIC']),
  L(['Laboratorios Valdesauce', 'LVSC'], ['Clínicas Buenaurora', 'CBNA'], ['Vacunas Pinchaleve', 'VPLV'], ['Prótesis Andariega', 'PAND'], ['Biotecnia Rioclaro del Alba', 'BRCA'],
    ['Farmacia Tilaserena', 'FTIL'], ['Óptica Lincevega', 'OLIN'], ['Dentales Muelafirme', 'DMUF'], ['Genética Espiralta', 'GESP'], ['Audífonos Oyebién', 'AOYB']),
  L(['Aceros Forjanegra', 'AFJN'], ['Grúas Altacumbre del Yunque', 'GACY'], ['Cementos Peñagris', 'CPGR'], ['Astilleros Velahonda', 'AVLH'], ['Tornillería Roscafina', 'TRFI'],
    ['Constructora Ladrillares', 'CLAD'], ['Maquinaria Engranalia', 'MENG'], ['Papeleras Hojablanca', 'PHJB'], ['Ferrocarriles Traviesal', 'FTRV'], ['Envases Cartonera Vieja', 'ECAV']),
  L(['Petróleos Pozohondo del Mar', 'PPHM'], ['Gases Llamazul', 'GLLA'], ['Solar Campodorado', 'SCDO'], ['Eólica Vientolargo', 'EVLA'], ['Refinerías Costabruma', 'RCBR'],
    ['Minas Carbonegral', 'MCNG'], ['Oleoductos Tuberalta', 'OTUB'], ['Biomasa Montepiña', 'BMPI'], ['Perforaciones Brocalinda', 'PBRL'], ['Hidrógeno Nubeligera', 'HNUL']),
  L(['Eléctrica Brañaluz', 'EBRZ'], ['Aguas de Presamansa', 'AGPM'], ['Autopistas Rectalarga', 'ARTL'], ['Gasoductos Vallesordo', 'GVSD'], ['Puertos Mareabaja', 'PMBJ'],
    ['Residuos Verdelimpio', 'RVLP'], ['Aeropuertos Pistalisa', 'APIS'], ['Alumbrado Faroleda', 'AFLD'], ['Depuradoras Riomanso', 'DRMN'], ['Telefonía Hilolargo', 'THIL']),
  L(['Banco Valdemoneda', 'BVMD'], ['Seguros Peñasanta', 'SPST'], ['Hipotecas Casapropia', 'HCPR'], ['Caja Alcancía del Sur', 'CALC'], ['Reaseguros Porsiacaso', 'RPSC'],
    ['Inversiones Talegafirme', 'ITLF'], ['Pagos Monederoll', 'PMON'], ['Mutua Paraguas', 'MPRG'], ['Tarjetas Plastidoro', 'TPLD'], ['Alquileres Llavenmano', 'ALLM']),
]);
