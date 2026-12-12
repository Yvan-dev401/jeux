// Bouton plein écran de la barre du haut, présent sur toutes les pages.
//
// Là où l'API existe (ordinateur, Android), il bascule l'affichage. Safari sur
// iPhone ne la propose pas pour une page : le même bouton y ouvre alors la
// marche à suivre pour ajouter le site à l'écran d'accueil, qui l'affiche sans
// aucune barre. Le bouton ne disparaît donc jamais faute d'API — il fait la
// meilleure chose possible sur l'appareil.
//
// Le module se branche tout seul sur [data-plein-ecran].

const racine = () => document.documentElement;

const elementActif = () => document.fullscreenElement || document.webkitFullscreenElement || null;

/**
 * On se fie à l'existence de la méthode plutôt qu'à `fullscreenEnabled`, qui
 * ment dans les deux sens selon les moteurs. Seul l'appel réel fait foi.
 */
const apiDisponible = () => {
  const element = racine();
  return Boolean(element.requestFullscreen || element.webkitRequestFullscreen);
};

/** Vrai quand la page tourne déjà sans interface de navigateur. */
export const dejaSansNavigateur = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  window.matchMedia('(display-mode: fullscreen)').matches ||
  window.navigator.standalone === true;

export async function entrer() {
  const element = racine();
  const demande = element.requestFullscreen || element.webkitRequestFullscreen;
  if (!demande) return false;
  try {
    await demande.call(element, { navigationUI: 'hide' });
    return true;
  } catch {
    return false;
  }
}

export async function sortir() {
  const quitter = document.exitFullscreen || document.webkitExitFullscreen;
  if (!quitter) return false;
  try {
    await quitter.call(document);
    return true;
  } catch {
    return false;
  }
}

export const basculer = () => (elementActif() ? sortir() : entrer());

/** La marche à suivre pour iPhone, construite à la demande. */
function dialogueEcranAccueil() {
  let dialogue = document.getElementById('dialogue-ecran-accueil');
  if (dialogue) return dialogue;

  dialogue = document.createElement('dialog');
  dialogue.id = 'dialogue-ecran-accueil';
  dialogue.className = 'dialogue-ecran-accueil';
  dialogue.setAttribute('aria-labelledby', 'titre-ecran-accueil');
  dialogue.innerHTML = `
    <p class="dialogue-ecran-accueil__etiquette">Plein écran</p>
    <h2 id="titre-ecran-accueil">Sur iPhone, passe par l'écran d'accueil.</h2>
    <p>
      Safari ne sait pas mettre une page en plein écran. Il peut en revanche
      ouvrir le site comme une application, sans barre d'adresse ni onglets :
    </p>
    <ol>
      <li>Touche le bouton <strong>Partager</strong> de Safari.</li>
      <li>Choisis <strong>Sur l'écran d'accueil</strong>, puis <strong>Ajouter</strong>.</li>
      <li>Ouvre <strong>Jeux</strong> depuis sa nouvelle icône.</li>
    </ol>
    <p>C'est permanent : plus rien à réactiver à chaque partie.</p>
    <button class="bouton bouton--large" type="button" data-ferme-ecran-accueil>Compris</button>
  `;
  document.body.append(dialogue);

  dialogue.querySelector('[data-ferme-ecran-accueil]').addEventListener('click', () => dialogue.close());
  // Un clic hors du contenu referme, comme on s'y attend.
  dialogue.addEventListener('click', (e) => {
    if (e.target === dialogue) dialogue.close();
  });
  return dialogue;
}

export function installerPleinEcran() {
  const boutons = [...document.querySelectorAll('[data-plein-ecran]')];
  if (!boutons.length) return;

  // Déjà lancé depuis l'écran d'accueil : il n'y a plus de barre à retirer.
  if (dejaSansNavigateur()) {
    for (const bouton of boutons) bouton.hidden = true;
    return;
  }

  const rafraichir = () => {
    const actif = Boolean(elementActif());
    for (const bouton of boutons) {
      bouton.setAttribute('aria-pressed', String(actif));
      bouton.setAttribute('aria-label', actif ? 'Quitter le plein écran' : 'Passer en plein écran');
      bouton.title = actif ? 'Quitter le plein écran' : 'Plein écran';
    }
    racine().classList.toggle('est-plein-ecran', actif);
  };

  for (const bouton of boutons) {
    bouton.hidden = false;
    bouton.addEventListener('click', async () => {
      if (!apiDisponible()) {
        dialogueEcranAccueil().showModal();
        return;
      }
      const dedans = Boolean(elementActif());
      const reussi = await basculer();
      if (reussi) return;
      // Refus à l'entrée : le navigateur annonçait une capacité qu'il n'a pas.
      // Plutôt qu'un bouton sans effet, on montre le chemin qui marche.
      if (dedans) rafraichir();
      else dialogueEcranAccueil().showModal();
    });
  }

  document.addEventListener('fullscreenchange', rafraichir);
  document.addEventListener('webkitfullscreenchange', rafraichir);
  rafraichir();
}
