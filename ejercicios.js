'use strict';
/* =========================================================
   Gym — catálogo de ejercicios

   Cada ejercicio: [id, nombre, grupo, medida]
     id      nombre de sus fotos en img/ej/<id>-0.jpg y -1.jpg
             (posición inicial y final del movimiento). No cambiarlo:
             las rutinas y los registros guardados lo usan.
     medida  cómo se anota cada serie (ver MEDIDAS): 'kg' si se omite.

   Fotos: Free Exercise DB (github.com/yuhonas/free-exercise-db),
   de dominio público (Unlicense), achicadas para que pesen poco.
   ========================================================= */

const GRUPOS = [
  { id: 'pecho',      nombre: 'Pecho' },
  { id: 'espalda',    nombre: 'Espalda' },
  { id: 'hombros',    nombre: 'Hombros' },
  { id: 'biceps',     nombre: 'Bíceps' },
  { id: 'triceps',    nombre: 'Tríceps' },
  { id: 'piernas',    nombre: 'Piernas' },
  { id: 'gluteos',    nombre: 'Glúteos' },
  { id: 'gemelos',    nombre: 'Gemelos' },
  { id: 'abdomen',    nombre: 'Abdomen' },
  { id: 'antebrazos', nombre: 'Antebrazos' },
  { id: 'cardio',     nombre: 'Cardio' },
];

/* Cómo se anota una serie. `a` y `b` son los dos números de cada serie.
   corp: peso corporal; los kg son lastre (0 o vacío = sin lastre). */
const MEDIDAS = {
  kg:     { a: 'kg',       b: 'reps', objetivo: 'reps' },
  corp:   { a: 'kg extra', b: 'reps', objetivo: 'reps' },
  seg:    { a: 'kg extra', b: 'seg',  objetivo: 'seg' },
  cardio: { a: 'km',       b: 'min',  objetivo: 'min' },
};

const CATALOGO = [
  // Pecho
  ['press-banca', 'Press de banca plano con barra', 'pecho'],
  ['press-inclinado-barra', 'Press inclinado con barra', 'pecho'],
  ['press-declinado-barra', 'Press declinado con barra', 'pecho'],
  ['press-plano-mancuernas', 'Press plano con mancuernas', 'pecho'],
  ['press-inclinado-mancuernas', 'Press inclinado con mancuernas', 'pecho'],
  ['press-pecho-maquina', 'Press de pecho en máquina', 'pecho'],
  ['press-banca-smith', 'Press de banca en Smith', 'pecho'],
  ['aperturas-mancuernas', 'Aperturas con mancuernas', 'pecho'],
  ['aperturas-inclinadas', 'Aperturas inclinadas con mancuernas', 'pecho'],
  ['cruce-poleas', 'Cruce de poleas', 'pecho'],
  ['aperturas-polea-baja', 'Aperturas en polea (banco inclinado)', 'pecho'],
  ['peck-deck', 'Peck deck (mariposa)', 'pecho'],
  ['pullover', 'Pullover con mancuerna', 'pecho'],
  ['flexiones', 'Flexiones de brazos', 'pecho', 'corp'],
  ['fondos-pecho', 'Fondos para pecho', 'pecho', 'corp'],

  // Espalda
  ['dominadas', 'Dominadas', 'espalda', 'corp'],
  ['dominadas-supinas', 'Dominadas supinas', 'espalda', 'corp'],
  ['jalon-pecho', 'Jalón al pecho', 'espalda'],
  ['jalon-cerrado', 'Jalón al pecho agarre cerrado', 'espalda'],
  ['jalon-triangulo', 'Jalón con triángulo', 'espalda'],
  ['remo-barra', 'Remo con barra', 'espalda'],
  ['remo-mancuerna', 'Remo con mancuerna a un brazo', 'espalda'],
  ['remo-polea', 'Remo sentado en polea', 'espalda'],
  ['remo-t', 'Remo en T', 'espalda'],
  ['remo-maquina', 'Remo alto en máquina', 'espalda'],
  ['remo-invertido', 'Remo invertido', 'espalda', 'corp'],
  ['pullover-polea', 'Pullover en polea (brazos rectos)', 'espalda'],
  ['peso-muerto', 'Peso muerto', 'espalda'],
  ['hiperextensiones', 'Hiperextensiones lumbares', 'espalda', 'corp'],

  // Hombros
  ['press-militar', 'Press militar con barra', 'hombros'],
  ['press-hombros-mancuernas', 'Press de hombros con mancuernas', 'hombros'],
  ['press-hombros-maquina', 'Press de hombros en máquina', 'hombros'],
  ['press-arnold', 'Press Arnold', 'hombros'],
  ['vuelos-laterales', 'Vuelos laterales con mancuernas', 'hombros'],
  ['vuelos-laterales-sentado', 'Vuelos laterales sentado', 'hombros'],
  ['vuelos-laterales-polea', 'Vuelos laterales en polea', 'hombros'],
  ['vuelos-frontales', 'Vuelos frontales con mancuernas', 'hombros'],
  ['pajaros', 'Pájaros (deltoides posterior)', 'hombros'],
  ['pajaros-maquina', 'Deltoides posterior en máquina', 'hombros'],
  ['face-pull', 'Face pull', 'hombros'],
  ['remo-menton', 'Remo al mentón', 'hombros'],
  ['encogimientos-barra', 'Encogimientos con barra (trapecio)', 'hombros'],
  ['encogimientos-mancuernas', 'Encogimientos con mancuernas', 'hombros'],

  // Bíceps
  ['curl-barra', 'Curl con barra', 'biceps'],
  ['curl-barra-w', 'Curl con barra W', 'biceps'],
  ['curl-mancuernas', 'Curl con mancuernas', 'biceps'],
  ['curl-alternado', 'Curl alternado con mancuernas', 'biceps'],
  ['curl-martillo', 'Curl martillo', 'biceps'],
  ['curl-inclinado', 'Curl inclinado con mancuernas', 'biceps'],
  ['curl-scott', 'Curl Scott (predicador)', 'biceps'],
  ['curl-concentrado', 'Curl concentrado', 'biceps'],
  ['curl-polea', 'Curl en polea', 'biceps'],
  ['curl-martillo-polea', 'Curl martillo en polea con soga', 'biceps'],
  ['curl-maquina', 'Curl de bíceps en máquina', 'biceps'],
  ['curl-arana', 'Curl araña (boca abajo en banco)', 'biceps'],

  // Tríceps
  ['triceps-polea', 'Extensión de tríceps en polea', 'triceps'],
  ['triceps-soga', 'Extensión de tríceps con soga', 'triceps'],
  ['triceps-tras-nuca-polea', 'Extensión tras nuca en polea', 'triceps'],
  ['press-frances', 'Press francés', 'triceps'],
  ['triceps-tras-nuca', 'Extensión tras nuca con mancuerna', 'triceps'],
  ['patada-triceps', 'Patada de tríceps', 'triceps'],
  ['press-cerrado', 'Press de banca agarre cerrado', 'triceps'],
  ['fondos-paralelas', 'Fondos en paralelas', 'triceps', 'corp'],
  ['fondos-banco', 'Fondos en banco', 'triceps', 'corp'],
  ['triceps-maquina', 'Extensión de tríceps en máquina', 'triceps'],

  // Piernas
  ['sentadilla', 'Sentadilla con barra', 'piernas'],
  ['sentadilla-frontal', 'Sentadilla frontal', 'piernas'],
  ['sentadilla-goblet', 'Sentadilla goblet', 'piernas'],
  ['sentadilla-smith', 'Sentadilla en Smith', 'piernas'],
  ['sentadilla-hack', 'Sentadilla hack', 'piernas'],
  ['prensa', 'Prensa de piernas', 'piernas'],
  ['sillon-cuadriceps', 'Sillón de cuádriceps', 'piernas'],
  ['camilla-isquios', 'Camilla de isquiotibiales', 'piernas'],
  ['curl-femoral-sentado', 'Curl femoral sentado', 'piernas'],
  ['peso-muerto-rumano', 'Peso muerto rumano', 'piernas'],
  ['peso-muerto-piernas-rigidas', 'Peso muerto piernas rígidas', 'piernas'],
  ['peso-muerto-sumo', 'Peso muerto sumo', 'piernas'],
  ['estocadas', 'Estocadas con mancuernas', 'piernas'],
  ['estocadas-barra', 'Estocadas con barra', 'piernas'],
  ['sentadilla-bulgara', 'Estocada estática (búlgara)', 'piernas'],
  ['subidas-cajon', 'Subidas al cajón', 'piernas'],
  ['buenos-dias', 'Buenos días', 'piernas'],
  ['aductores', 'Aductores en máquina', 'piernas'],

  // Glúteos
  ['hip-thrust', 'Hip thrust con barra', 'gluteos'],
  ['puente-gluteos', 'Puente de glúteos con barra', 'gluteos'],
  ['puente-una-pierna', 'Puente de glúteos a una pierna', 'gluteos', 'corp'],
  ['patada-gluteo', 'Patada de glúteo', 'gluteos'],
  ['patada-gluteo-polea', 'Patada de glúteo en polea', 'gluteos'],
  ['abductores', 'Abductores en máquina', 'gluteos'],
  ['swing-pesa-rusa', 'Swing con pesa rusa', 'gluteos'],

  // Gemelos
  ['gemelos-parado', 'Gemelos parado', 'gemelos'],
  ['gemelos-sentado', 'Gemelos sentado', 'gemelos'],
  ['gemelos-prensa', 'Gemelos en prensa', 'gemelos'],
  ['gemelos-smith', 'Gemelos en Smith', 'gemelos'],
  ['gemelos-burro', 'Gemelos tipo burro', 'gemelos'],

  // Abdomen
  ['crunch', 'Abdominales (crunch)', 'abdomen', 'corp'],
  ['crunch-inverso', 'Crunch inverso', 'abdomen', 'corp'],
  ['crunch-declinado', 'Crunch en banco declinado', 'abdomen', 'corp'],
  ['crunch-polea', 'Crunch en polea', 'abdomen'],
  ['crunch-maquina', 'Crunch en máquina', 'abdomen'],
  ['plancha', 'Plancha', 'abdomen', 'seg'],
  ['plancha-lateral', 'Plancha lateral', 'abdomen', 'seg'],
  ['elevacion-piernas-colgado', 'Elevación de piernas colgado', 'abdomen', 'corp'],
  ['elevacion-piernas-banco', 'Elevación de piernas acostado', 'abdomen', 'corp'],
  ['giros-rusos', 'Giros rusos', 'abdomen', 'corp'],
  ['rueda-abdominal', 'Rueda abdominal', 'abdomen', 'corp'],
  ['bicicleta-abdominal', 'Bicicleta abdominal', 'abdomen', 'corp'],
  ['escaladores', 'Escaladores', 'abdomen', 'seg'],

  // Antebrazos
  ['curl-muneca', 'Curl de muñeca con barra', 'antebrazos'],
  ['curl-muneca-inverso', 'Curl de muñeca invertido', 'antebrazos'],
  ['curl-inverso', 'Curl invertido con barra', 'antebrazos'],
  ['paseo-granjero', 'Paseo del granjero', 'antebrazos', 'seg'],

  // Cardio
  ['cinta', 'Cinta (correr o caminar)', 'cardio', 'cardio'],
  ['bicicleta-fija', 'Bicicleta fija', 'cardio', 'cardio'],
  ['bicicleta-reclinada', 'Bicicleta reclinada', 'cardio', 'cardio'],
  ['eliptico', 'Elíptico', 'cardio', 'cardio'],
  ['remo-ergometro', 'Remo ergómetro', 'cardio', 'cardio'],
  ['escaladora', 'Escaladora', 'cardio', 'cardio'],
  ['soga', 'Saltar la soga', 'cardio', 'cardio'],
];
