<!-- Merci de garder ce template court et factuel. -->

## Changement

…

## Sécurité

- [ ] Aucun secret ajouté (clé, token, `.env`, base, certificat).
- [ ] Toute nouvelle route sensible vérifie la session **et** le rôle.
- [ ] Toute ressource accédée par ID vérifie son propriétaire.
- [ ] Aucune entrée utilisateur concaténée dans SQL, HTML, une URL ou un chemin.
- [ ] Prix / quantités / promos recalculés côté serveur (si applicable).
- [ ] Upload validé (taille, MIME réel, extension, stockage) (si applicable).
- [ ] Les tests n'ont pas été affaiblis.

## Tests

- [ ] `npm test`
- [ ] `npm run security`
- [ ] Test manuel du cas d'abus principal

## Notes de déploiement

Variables d'environnement, migration, rotation de secret, retour arrière…
