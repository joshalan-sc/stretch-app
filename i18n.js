// English source strings are stable keys. User-entered text is passed through untouched.
import { exercises, guidedFrench } from './exercises.js';
import { stretches } from './library.js';

const french = {
  Home: 'Accueil', Library: 'Bibliothèque', History: 'Historique', Progress: 'Progrès',
  'Daily activity': 'Activité quotidienne', 'Daily activity goal': 'Objectif quotidien',
  'Current weight': 'Poids actuel', Steps: 'Pas', 'What would you like to do?': 'Que souhaitez-vous faire ?',
  Stretch: 'Étirements', Strength: 'Renforcement', Activities: 'Activités',
  'Create custom routine': 'Créer une routine', 'Import routine': 'Importer une routine',
  'Exercise & activity': 'Exercices et activités', Exercises: 'Exercices', 'Custom routines': 'Routines personnalisées',
  'Estimated time includes planned holds and side switches.': 'La durée estimée inclut les maintiens prévus et les changements de côté.',
  Start: 'Démarrer', 'Edit routine': 'Modifier la routine', 'Export routine': 'Exporter la routine',
  'Back to routines': 'Retour aux routines', 'No saved strength routines yet.': 'Aucune routine de renforcement enregistrée.',
  Equipment: 'Matériel', All: 'Tout', Bodyweight: 'Poids du corps', Dumbbells: 'Haltères',
  'Resistance band': 'Élastique', 'Body area': 'Zone du corps', Type: 'Type', Measurement: 'Mesure',
  'Sets and repetitions': 'Séries et répétitions', Duration: 'Durée', Weight: 'Poids',
  Difficulty: 'Difficulté', Beginner: 'Débutant', Intermediate: 'Intermédiaire', Advanced: 'Avancé', Unspecified: 'Non précisé',
  'Create exercise': 'Créer un exercice', 'Build a routine': 'Créer une routine', 'Routine name': 'Nom de la routine',
  'Filter movements': 'Filtrer les mouvements', Movement: 'Mouvement', 'Add movement': 'Ajouter un mouvement',
  'Save routine': 'Enregistrer la routine', 'Clear draft': 'Effacer le brouillon', 'Saved routines': 'Routines enregistrées',
  'Log activity': 'Enregistrer une activité', Stopwatch: 'Chronomètre', 'Save elapsed time': 'Enregistrer le temps',
  'Logged activity': 'Activités enregistrées', 'No activities logged yet.': 'Aucune activité enregistrée.',
  'Log weight': 'Enregistrer le poids', 'Log another date': 'Saisir une autre date', 'Weight trends': 'Évolution du poids',
  Date: 'Date', Time: 'Heure', Actions: 'Actions', 'Body weight history': 'Historique du poids',
  Show: 'Afficher', 'All activity': 'Toutes les activités', 'Date range': 'Période', 'All dates': 'Toutes les dates',
  'Last 30 days': '30 derniers jours', 'Last 90 days': '90 derniers jours',
  'Stretch library': 'Bibliothèque d’étirements', 'Exercise library →': 'Bibliothèque d’exercices →',
  '← Routines': '← Routines', End: 'Terminer', Pause: 'Pause', Skip: 'Passer',
  'Routine complete': 'Routine terminée', 'Undo log': 'Annuler l’enregistrement',
  'Routine finished': 'Routine terminée', 'Elapsed time': 'Temps écoulé',
  'Exercises logged': 'Exercices enregistrés', 'Well done! Your exercises have been saved.': 'Bravo ! Vos exercices ont été enregistrés.',
  'No exercises were logged this time.': 'Aucun exercice enregistré cette fois.',
  'movement logged': 'mouvement enregistré', 'movements logged': 'mouvements enregistrés', skipped: 'passé(s)',
  'Routine time': 'Durée de la routine', 'Stretch time': 'Temps d’étirement',
  'Your routine has ended.': 'Votre routine est terminée.', 'Well done!': 'Bravo !',
  'Weight (kg)': 'Poids (kg)', 'Save weight': 'Enregistrer le poids', Cancel: 'Annuler',
  'Activity name': 'Nom de l’activité', 'Minutes (optional)': 'Minutes (facultatif)',
  'Distance in km (optional)': 'Distance en km (facultatif)', 'Note (optional)': 'Note (facultative)',
  'Save activity': 'Enregistrer l’activité', 'Daily steps': 'Pas quotidiens', 'Step total': 'Nombre de pas',
  'Save steps': 'Enregistrer les pas', 'Personal setup note': 'Note personnelle de préparation',
  'Save setup note': 'Enregistrer la note', 'Edit exercise': 'Modifier l’exercice', 'Archive exercise': 'Archiver l’exercice',
  'Swap for this session': 'Remplacer pour cette séance', Sides: 'Côtés', 'Both sides': 'Les deux côtés',
  'Left only': 'Gauche uniquement', 'Right only': 'Droite uniquement', 'Reps per set': 'Répétitions par série',
  Sets: 'Séries', Seconds: 'Secondes', 'Start timer': 'Démarrer le minuteur', 'Log exercise': 'Enregistrer l’exercice',
  Close: 'Fermer', Name: 'Nom', 'Muscle groups': 'Groupes musculaires', 'Record weight (kg)': 'Noter le poids (kg)',
  'Instructions (optional)': 'Instructions (facultatives)', 'Save exercise': 'Enregistrer l’exercice',
  'Back to routine': 'Retour à la routine', Settings: 'Paramètres',
  'Welcome to Move. Personalise your app or choose Done to skip.': 'Bienvenue dans Move. Personnalisez votre application ou choisissez Terminé pour passer.',
  'Name or nickname (optional)': 'Nom ou surnom (facultatif)', 'Save name': 'Enregistrer le nom',
  Dark: 'Sombre', 'Dark theme': 'Thème sombre', 'Chime off': 'Son désactivé', 'Chime on': 'Son activé',
  Chime: 'Signal sonore', 'Color scheme': 'Couleurs', Navy: 'Bleu marine', Plum: 'Prune', Slate: 'Ardoise',
  Red: 'Rouge', Yellow: 'Jaune', Green: 'Vert', Orange: 'Orange', Brown: 'Brun', Lime: 'Vert lime', Movement: 'Activité',
  'Daily activity goal in minutes': 'Objectif quotidien en minutes', 'Save goal': 'Enregistrer l’objectif',
  'Disable goal': 'Désactiver l’objectif', 'About Move': 'À propos de Move',
  'Move is a free personal movement journal, exercise guide and progress tracker. It has no ads or registration. Your records stay in this browser. Export a backup before clearing site data or changing devices.': 'Move est un journal d’activité gratuit, un guide d’exercices et un outil de suivi des progrès, sans publicité ni inscription. Vos données restent dans ce navigateur. Exportez une sauvegarde avant d’effacer les données du site ou de changer d’appareil.',
  'Routine files include movement names, structure and required custom definitions. Full backups contain your personal records and preferences. Use History to delete activity and weight entries. Clearing browser storage removes local records.': 'Les fichiers de routine comprennent les mouvements, leur structure et les définitions personnalisées nécessaires. Les sauvegardes complètes contiennent vos données et préférences. Utilisez l’historique pour supprimer des activités ou des pesées. Effacer les données du navigateur supprime les données locales.',
  "To install, open Move in your mobile browser and choose Install app or Add to Home Screen from its menu. On iPhone, use Safari's Share menu and Add to Home Screen.": 'Pour installer Move, ouvrez-le dans votre navigateur mobile et choisissez Installer l’application ou Ajouter à l’écran d’accueil. Sur iPhone, utilisez le menu Partager de Safari, puis Sur l’écran d’accueil.',
  'Check for updates': 'Vérifier les mises à jour', 'Apply update': 'Installer la mise à jour',
  Backup: 'Sauvegarde', 'Export backup': 'Exporter la sauvegarde', 'Import backup': 'Importer une sauvegarde', Done: 'Terminé',
  Language: 'Langue', 'Follow device language': 'Suivre la langue de l’appareil', 'Apply language': 'Appliquer la langue',
  'Main navigation': 'Navigation principale', 'Exercise and activity': 'Exercices et activités', 'Move home': 'Accueil Move',
  'Stopwatch elapsed time': 'Temps écoulé', 'Start stopwatch': 'Démarrer le chronomètre',
  'Pause stopwatch': 'Mettre le chronomètre en pause', 'Resume stopwatch': 'Reprendre le chronomètre',
  'Reset stopwatch': 'Réinitialiser le chronomètre', 'Routine progress': 'Avancement de la routine',
  'Time remaining': 'Temps restant', 'Quick durations': 'Durées rapides', Optional: 'Facultatif',
  'Name, body area or equipment': 'Nom, zone du corps ou matériel', General: 'Général',
  'Wake Up': 'Réveil', 'Full Body': 'Corps entier', 'Full Body · 10 min': 'Corps entier · 10 min', 'Full Body · 15 min': 'Corps entier · 15 min',
  Walk: 'Marche', Swim: 'Natation', Cycling: 'Vélo', Kayaking: 'Kayak', Football: 'Football', 'Other activity': 'Autre activité',
  'Body weight': 'Poids corporel', 'Log first weight': 'Saisir le poids', 'Enter steps': 'Saisir les pas',
  Standing: 'Debout', 'Lying down': 'Allongé', 'On the floor': 'Au sol', Mobility: 'Mobilité', 'Yoga pose': 'Posture de yoga',
  Legs: 'Jambes', Hamstrings: 'Ischio-jambiers', Ankles: 'Chevilles', Hips: 'Hanches', Back: 'Dos',
  Chest: 'Poitrine', Shoulders: 'Épaules', shoulders: 'épaules', Arms: 'Bras', wrists: 'poignets',
  Head: 'Tête', neck: 'cou', 'Arms & wrists': 'Bras et poignets', 'Head & neck': 'Tête et cou',
  triceps: 'triceps', biceps: 'biceps', Quads: 'Quadriceps', glutes: 'fessiers', Core: 'Tronc', Calves: 'Mollets',
  'Full body': 'Corps entier', 'sturdy support': 'support stable',
  bench: 'banc', rack: 'support', Barbell: 'Barre', Kettlebell: 'Kettlebell', 'Pull-up bar': 'Barre de traction',
  'Cable machine': 'Machine à câbles', 'Gym machine': 'Machine de musculation', 'sturdy step': 'marche stable',
  'Stability ball': 'Ballon de stabilité',
  'Switch sides': 'Changer de côté', 'Move to the floor': 'Descendre au sol', 'Stand up': 'Se relever',
  'Get ready': 'Se préparer', Left: 'Gauche', Right: 'Droite', Both: 'Les deux',
  'Left side': 'Côté gauche', 'Right side': 'Côté droit', 'Left side shown': 'Côté gauche affiché',
  'includes changeovers': 'transitions incluses', 'sec per side': 's par côté', sec: 's',
  movement: 'mouvement', movements: 'mouvements', 'Back to library': 'Retour à la bibliothèque',
  'Duration per side': 'Durée par côté', 'Timer complete': 'Minuteur terminé', 'Start again': 'Recommencer',
  Resume: 'Reprendre', Hold: 'Maintenir', Changeover: 'Transition', Paused: 'En pause',
  'Ease out and set up for the next hold.': 'Relâchez doucement et préparez le mouvement suivant.',
  'Next: ': 'Suivant : ', Finish: 'Fin', 'switch sides': 'changer de côté',
  'Saved to your activity log.': 'Enregistré dans votre journal.',
  'The saved activity log could not be opened.': 'Impossible d’ouvrir le journal enregistré.',
  'Could not save. Check that browser storage is available and try again.': 'Enregistrement impossible. Vérifiez le stockage du navigateur et réessayez.',
  Edit: 'Modifier', Delete: 'Supprimer', 'Delete this activity?': 'Supprimer cette activité ?',
  'Activity deleted.': 'Activité supprimée.', 'Duplicate saved for review': 'Doublon conservé pour vérification',
  'No entries in this date range.': 'Aucune entrée pour cette période.', 'No activity logged yet.': 'Aucune activité enregistrée.',
  'Timed activity by day': 'Durée des activités par jour', 'Choose an activity under Show to see its individual progress.': 'Choisissez une activité dans Afficher pour voir son évolution.',
  'Weight per dumbbell': 'Poids par haltère', 'Total reps': 'Total des répétitions', 'Time per entry': 'Durée par entrée',
  'Distance per ride': 'Distance par sortie à vélo', 'Distance per walk': 'Distance par marche', 'Distance per entry': 'Distance par entrée',
  'Edit weight': 'Modifier le poids', 'Weight saved.': 'Poids enregistré.', 'Make this entry active': 'Activer cette entrée',
  'Update existing entry': 'Mettre à jour l’entrée existante', "Edit today's weight": 'Modifier le poids du jour',
  'No weigh-ins yet.': 'Aucune pesée enregistrée.', 'Duplicate entries are kept for review. Edit one to move it to another date or make it active.': 'Les doublons sont conservés pour vérification. Modifiez une entrée pour changer sa date ou l’activer.',
  Review: 'Vérifier', 'Weight deleted.': 'Poids supprimé.', Latest: 'Dernière mesure',
  'Weight axis zoomed to your measurements': 'Échelle de poids adaptée à vos mesures', 'Chart data': 'Données du graphique',
  'Seconds per side': 'Secondes par côté', 'Planned sets': 'Séries prévues', 'Move up': 'Monter', 'Move down': 'Descendre',
  Remove: 'Retirer', 'Edit stretch preset': 'Modifier la routine d’étirements', 'Build a stretch routine': 'Créer une routine d’étirements',
  'Build a strength routine': 'Créer une routine de renforcement', 'Restore draft': 'Restaurer le brouillon',
  'Routine imported.': 'Routine importée.', 'Could not import routine: ': 'Importation de la routine impossible : ',
  'Last logged': 'Dernier enregistrement', 'Weight per dumbbell (kg)': 'Poids par haltère (kg)',
  'End routine': 'Terminer la routine', 'Log & continue': 'Enregistrer et continuer', 'Hold position': 'Maintenir la position',
  'Routine complete.': 'Routine terminée.', Easier: 'Plus facile', Standard: 'Standard', Harder: 'Plus difficile',
  Dumbbell: 'Haltère', 'Band alternative': 'Variante avec élastique', 'No-jump alternative': 'Variante sans saut',
  'Edit activity': 'Modifier l’activité', 'Enter an activity name and valid date and time.': 'Saisissez un nom d’activité, une date et une heure valides.',
  'Activity saved.': 'Activité enregistrée.', 'Steps saved.': 'Pas enregistrés.', 'Preset log undone.': 'Enregistrement annulé.',
  'Log removed.': 'Entrée supprimée.', 'Exercise library': 'Bibliothèque d’exercices',
  'Enter a name and add at least one movement.': 'Saisissez un nom et ajoutez au moins un mouvement.',
  'Preset saved.': 'Routine enregistrée.', 'Routine saved.': 'Routine enregistrée.',
  'Activity goal saved.': 'Objectif enregistré.', 'Activity goal disabled.': 'Objectif désactivé.',
  'Setup note saved.': 'Note enregistrée.', 'Archive this exercise? Past records and routines will keep it.': 'Archiver cet exercice ? Les anciennes entrées et routines le conserveront.',
  'Exercise archived.': 'Exercice archivé.', 'Enter a name.': 'Saisissez un nom.', 'Exercise saved.': 'Exercice enregistré.',
  'Profile saved.': 'Profil enregistré.', 'Name saved.': 'Nom enregistré.', 'Backup exported.': 'Sauvegarde exportée.',
  'Backup imported. Existing entries and daily step totals were kept.': 'Sauvegarde importée. Les entrées et totaux de pas existants ont été conservés.',
  'Could not import: ': 'Importation impossible : ', 'Preferences saved.': 'Préférences enregistrées.', 'Logged to Today.': 'Enregistré aujourd’hui.',
  'An update is ready in Settings.': 'Une mise à jour est disponible dans les paramètres.',
  'A new version is ready.': 'Une nouvelle version est prête.',
  'Update service is unavailable. Try again online.': 'Service de mise à jour indisponible. Réessayez en ligne.',
  'Checked for updates. An available update will appear here.': 'Vérification terminée. Une mise à jour disponible apparaîtra ici.',
  'Could not check for updates. Check your connection.': 'Vérification impossible. Vérifiez votre connexion.',
  'Finish or save your current session before updating.': 'Terminez ou enregistrez votre séance avant la mise à jour.',
  'Close and reopen Move to load the latest version.': 'Fermez puis rouvrez Move pour charger la dernière version.',
  'Close other Move windows and try again.': 'Fermez les autres fenêtres de Move et réessayez.',
  'Finish or save your current session before changing language.': 'Terminez ou enregistrez votre séance avant de changer de langue.',
  'This weight entry no longer exists.': 'Cette entrée de poids n’existe plus.',
  'Choose a Stretch App backup file.': 'Choisissez un fichier de sauvegarde Move.',
  'Invalid custom exercises.': 'Exercices personnalisés invalides.', 'Invalid exercise setup notes.': 'Notes de préparation invalides.',
  'The backup contains an invalid activity entry.': 'La sauvegarde contient une activité invalide.',
  'The backup contains an invalid routine.': 'La sauvegarde contient une routine invalide.',
  'Invalid routine type.': 'Type de routine invalide.', 'Invalid routine timing or set count.': 'Durée ou nombre de séries invalide.',
  'The backup contains an invalid stretch preset.': 'La sauvegarde contient une routine d’étirements invalide.',
  'The backup contains an invalid step total.': 'La sauvegarde contient un total de pas invalide.',
  'The backup contains an invalid activity goal.': 'La sauvegarde contient un objectif invalide.',
  'The backup contains an invalid profile.': 'La sauvegarde contient un profil invalide.',
  'Invalid application preferences.': 'Préférences invalides.', 'A weight is already recorded for that day.': 'Un poids est déjà enregistré pour cette date.',
  'Invalid routine.': 'Routine invalide.', 'Choose a Move routine file.': 'Choisissez un fichier de routine Move.',
  Lowered: 'En bas', Raised: 'En haut', reps: 'rép.', '15 sec': '15 s', '30 sec': '30 s', '45 sec': '45 s', '60 sec': '60 s',
  'Arm hanging': 'Bras pendant', 'Arms and knees up': 'Bras et genoux levés', 'Arms down': 'Bras baissés',
  'Arms extended': 'Bras tendus', 'Arms hanging': 'Bras pendants', 'Arms out': 'Bras écartés',
  'Arms straight': 'Bras tendus', 'At shoulders': 'Aux épaules', 'Back to standing': 'Retour debout',
  'Curled up': 'Buste relevé', Curled: 'Fléchi', 'Elbow back': 'Coude en arrière', 'Elbows bent': 'Coudes pliés',
  'Feet apart': 'Pieds écartés', 'Feet close': 'Pieds rapprochés', 'Feet together': 'Pieds joints',
  'Hands and knees': 'À quatre pattes', 'Hands by hips': 'Mains près des hanches', 'Hands overhead': 'Mains au-dessus de la tête',
  'Heel down': 'Talon baissé', 'Heel up': 'Talon levé', 'Heels down': 'Talons baissés',
  'Heels farther out': 'Talons éloignés', 'Heels up': 'Talons levés', 'High plank': 'Planche haute',
  'Hip hinge': 'Bascule des hanches', 'Hips down': 'Hanches baissées', 'Hips lifted': 'Hanches soulevées',
  'Knee forward': 'Genou en avant', 'Opposite arm and leg out': 'Bras et jambe opposés tendus',
  Overhead: 'Au-dessus de la tête', 'Press overhead': 'Développé au-dessus de la tête', 'Pressed up': 'Bras tendus',
  Squat: 'Squat', 'Step back and lower': 'Reculer et descendre', 'Step in and stand': 'Rapprocher le pied et se relever',
  'Step one foot back': 'Reculer un pied', 'Tap shoulder': 'Toucher l’épaule', 'Walk tall': 'Marcher droit',
  ' already has ': ' contient déjà ', ' at ': ' à ', ' on ': ' le ', ' of ': ' sur ', ' minutes': ' minutes',
  'You can keep that entry for review and make this one active.': 'Vous pouvez conserver cette entrée pour vérification et activer la nouvelle.',
  'You can update that entry.': 'Vous pouvez mettre à jour cette entrée.',
  'Delete the weight entry of ': 'Supprimer la pesée de ',
  'Timed activity by week': 'Durée des activités par semaine',
  'Timed activity by month': 'Durée des activités par mois',
  'Activity frequency and duration': 'Fréquence et durée des activités',
  entry: 'entrée', entries: 'entrées', set: 'série', sets: 'séries',
  'If the language changed, reopen Move to apply it.': 'Si la langue a changé, rouvrez Move pour l’appliquer.',
  'Restore profile and preferences from this backup? Your current profile and preferences will be replaced.': 'Restaurer le profil et les préférences de cette sauvegarde ? Vos préférences et votre profil actuels seront remplacés.',
  'Version 16.1 · Release 16.1': 'Version 16.1 · Édition 16.1',
  Menu: 'Menu', Filters: 'Filtres', 'Custom exercises': 'Exercices personnalisés', 'Start a routine': 'Démarrer une routine', 'Create a routine': 'Créer une routine',
  'My progress': 'Mes progrès', 'Routine browser': 'Bibliothèque de routines',
  'Activity log': 'Journal d’activité', 'Search routines': 'Rechercher des routines',
  'Search exercises': 'Rechercher des exercices', Mixed: 'Mixte', Custom: 'Personnalisé',
  Aerobics: 'Aérobic', Balance: 'Équilibre', Tag: 'Étiquette', Favourites: 'Favoris',
  'Clear filters': 'Effacer les filtres', 'Add to favourites': 'Ajouter aux favoris',
  'Remove from favourites': 'Retirer des favoris', 'Add to routine': 'Ajouter à une routine',
  'Easier version': 'Version plus facile', 'Harder version': 'Version plus difficile',
  'No matching routines.': 'Aucune routine correspondante.', 'Low impact': 'Faible impact',
  'Higher impact': 'Impact élevé', 'More noise': 'Plus bruyant', Quiet: 'Silencieux',
  'Small space': 'Petit espace', 'Side space': 'Espace latéral', Floor: 'Au sol',
  Seated: 'Assis', Chair: 'Chaise', Wall: 'Mur', 'Timed movement': 'Mouvement chronométré',
  'Left knee raised': 'Genou gauche levé', 'Right knee raised': 'Genou droit levé', 'Step sideways': 'Pas de côté',
  'Left heel lifted': 'Talon gauche levé', 'Right heel lifted': 'Talon droit levé', Guard: 'Garde',
  Punch: 'Coup de poing', 'Tap behind': 'Toucher derrière', 'Step and reach': 'Pas et extension',
  'Up to 5 minutes': 'Jusqu’à 5 minutes', 'Up to 10 minutes': 'Jusqu’à 10 minutes', 'Up to 20 minutes': 'Jusqu’à 20 minutes',
  'Morning mobility': 'Mobilité du matin', 'Bodyweight full body': 'Corps entier au poids du corps',
  'Dumbbell full body': 'Corps entier avec haltères', 'Band strength': 'Renforcement avec élastique',
  'Low-impact aerobics': 'Aérobic à faible impact', 'Standing movement': 'Mouvements debout',
  'Mixed full body': 'Corps entier mixte', 'Estimated duration': 'Durée estimée',
  Mat: 'Tapis', Stability: 'Stabilité', 'Heel extended': 'Talon avancé', 'Arms forward': 'Bras vers l’avant',
  'Hands at chest': 'Mains à la poitrine', 'Foot on step': 'Pied sur la marche', 'Standing on step': 'Debout sur la marche',
  'Also tagged': 'Autre étiquette', 'Keep moving': 'Continuez à bouger', 'Timed hold': 'Maintien chronométré',
  Repetitions: 'Répétitions', 'Favourites updated.': 'Favoris mis à jour.',
  'Invalid exercise favourites.': 'Favoris d’exercice invalides.',
  'Illustration pending review': 'Illustration en attente de vérification',
  Exercise: 'Exercice', 'Update now': 'Mettre à jour', Later: 'Plus tard',
  'Freestyle workout': 'Séance libre', 'Start freestyle workout': 'Démarrer une séance libre',
  'Resume freestyle workout': 'Reprendre la séance libre', 'Add exercise': 'Ajouter un exercice',
  'Back to workout': 'Retour à la séance', 'Save workout': 'Enregistrer la séance',
  'Save workout and create routine': 'Enregistrer et créer une routine',
  'Create routine from workout': 'Créer une routine à partir de la séance',
  'Discard workout': 'Abandonner la séance', 'Discard this unfinished workout?': 'Abandonner cette séance inachevée ?',
  'Could not recover the unfinished workout.': 'Impossible de récupérer la séance inachevée.',
  'Workout saved.': 'Séance enregistrée.', 'Invalid workout sessions.': 'Séances invalides.',
  'Enter valid exercise measurements.': 'Saisissez des mesures valides.',
  'Planned repetitions': 'Répétitions prévues',
  'Skip preparation': 'Passer la préparation',
  'Delete routine': 'Supprimer la routine', 'Delete this routine?': 'Supprimer cette routine ?',
  'Routine deleted.': 'Routine supprimée.', 'Invalid unfinished workout.': 'Séance inachevée invalide.',
  'Unfinished workout restored.': 'Séance inachevée restaurée.',
};

const movementTranslations = {
  ...guidedFrench,
  reach: ['Étirement vers le haut', 'Étirez les bras vers le haut en gardant les côtes détendues.'],
  side: ['Inclinaison latérale', 'Étirez-vous vers le haut puis inclinez-vous doucement du côté indiqué.'],
  chest: ['Ouverture de la poitrine', 'Tournez les paumes vers l’avant et ouvrez doucement la poitrine.'],
  calf: ['Étirement du mollet', 'Gardez le talon indiqué au sol derrière vous.'],
  neck: ['Inclinaison du cou', 'Inclinez l’oreille vers l’épaule indiquée.'],
  shoulder: ['Épaule en travers du corps', 'Ramenez le bras indiqué devant votre poitrine.'],
  wrist: ['Étirement du poignet', 'Paume vers le haut, abaissez doucement les doigts indiqués.'],
  fold: ['Bascule des hanches avec appui', 'Posez les mains sur les cuisses et reculez les hanches.'],
  wide: ['Transfert latéral du poids', 'Pliez le genou indiqué et gardez l’autre jambe tendue.'],
  knees: ['Genoux vers la poitrine', 'Ramenez les genoux vers vous et relâchez les épaules.'],
  twist: ['Rotation, genoux fléchis', 'Laissez tomber les deux genoux du côté indiqué.'],
  rest: ['Étirement de tout le corps', 'Étirez-vous en éloignant les talons et les mains.'],
  knee: ['Genou vers la poitrine', 'Ramenez le genou indiqué vers vous et gardez l’autre pied au sol.'],
  figure: ['Étirement en quatre', 'Croisez la cheville indiquée sur l’autre cuisse. Gardez le pied fléchi.'],
  hamstring: ['Étirement des ischio-jambiers', 'Soutenez l’arrière de la cuisse indiquée et tendez doucement la jambe.'],
  butterfly: ['Papillon allongé', 'Joignez les plantes des pieds et laissez les genoux s’ouvrir confortablement.'],
  anklePumps: ['Flexions de cheville', 'Posez les jambes au sol. Pointez les orteils puis ramenez-les vers vous.'],
  ankleCircles: ['Cercles de cheville', 'Talon au sol, tracez un petit cercle avec les orteils. Inversez le sens et changez de pied.'],
  bentCalf: ['Mollet, genou fléchi', 'Décalez légèrement les pieds. Pliez les genoux et gardez le talon arrière au sol. Changez de pied.'],
  heelHinge: ['Ischio-jambiers debout', 'Avancez un talon, orteils relevés. Fléchissez le genou arrière et basculez les hanches. Changez de pied.'],
  headTurn: ['Rotation douce de la tête', 'Gardez les épaules vers l’avant. Tournez lentement la tête de chaque côté en revenant au centre.'],
  upwardSalute: ['Salut vers le haut', 'Debout, levez les bras sur les côtés puis vers le haut, paumes vers l’intérieur. Relâchez les épaules.'],
  frontPlank: ['Planche sur les avant-bras', 'Placez les coudes sous les épaules. Alignez la tête et les talons et respirez régulièrement.'],
  kneelingPlank: ['Planche sur les genoux', 'Sur les avant-bras et les genoux, levez les hanches pour aligner épaules, hanches et genoux.'],
  sidePlank: ['Planche latérale sur les genoux', 'Allongez-vous du côté indiqué, genoux pliés et coude sous l’épaule. Soulevez les hanches.'],
  bridgeHold: ['Pont fessier maintenu', 'Sur le dos, genoux pliés et pieds à plat, soulevez les hanches. Respirez avec les côtes détendues.'],
  pushup: ['Pompes', 'Gardez le corps aligné et abaissez la poitrine entre les mains.'],
  kneePushup: ['Pompes sur les genoux', 'Alignez épaules, hanches et genoux en pliant les coudes.'],
  inclinePushup: ['Pompes mains surélevées', 'Posez les mains sur une surface stable et surélevée. Gardez le corps aligné en descendant.'],
  declinePushup: ['Pompes pieds surélevés', 'Posez les pieds sur une surface basse et stable. Gardez les hanches alignées en descendant.'],
  floorPress: ['Développé au sol avec haltères', 'Descendez jusqu’à effleurer le sol avec les bras, puis poussez vers le haut.'],
  benchPress: ['Développé couché avec haltères', 'Pieds au sol, descendez les haltères avec contrôle avant de les pousser vers le haut.'],
  triceps: ['Extension des triceps au-dessus de la tête', 'Tenez un haltère fermement et pliez les coudes sans cambrer le dos.'],
  snowAngel: ['Ange inversé au sol', 'Sur le ventre, balayez les bras des côtés vers le dessus de la tête.'],
  row: ['Tirage d’un bras avec haltère', 'Appuyez la main libre sur la cuisse et tirez le coude vers la hanche.'],
  bandRow: ['Tirage d’un bras avec élastique', 'Bloquez l’élastique sous le pied avant, basculez les hanches et tirez le coude en arrière.'],
  curl: ['Curl avec haltères', 'Gardez les coudes près du corps et redescendez lentement les haltères.'],
  hammerCurl: ['Curl marteau', 'Gardez les paumes face à face et évitez de balancer le corps.'],
  pike: ['Pompes en V', 'Levez les hanches, puis pliez les coudes pour rapprocher la tête du sol.'],
  taps: ['Touchers d’épaule', 'En planche haute, touchez une épaule en gardant les hanches stables.'],
  overheadPress: ['Développé épaules avec haltères', 'Poussez les haltères au-dessus de la tête en gardant les côtes au-dessus des hanches.'],
  lateralRaise: ['Élévations latérales avec haltères', 'Levez les bras sur les côtés jusqu’aux épaules, coudes légèrement fléchis.'],
  reverseFly: ['Oiseau avec haltères', 'Basculez les hanches et ouvrez les bras sur les côtés, coudes légèrement fléchis.'],
  squat: ['Squat', 'Descendez entre les hanches en gardant les genoux dans l’axe des orteils.'],
  lunge: ['Fente arrière', 'Reculez un pied et descendez avec contrôle. Poussez sur le pied avant pour revenir.'],
  wallSit: ['Chaise au mur', 'Appuyez le dos au mur et maintenez une profondeur confortable.'],
  goblet: ['Squat gobelet avec haltère', 'Tenez un haltère près de la poitrine en descendant.'],
  weightedLunge: ['Fente arrière avec haltères', 'Tenez les haltères de chaque côté et gardez le pied avant au sol.'],
  bridge: ['Pont fessier', 'Poussez sur les pieds pour soulever les hanches, puis redescendez lentement.'],
  walkout: ['Pont fessier avec marche des talons', 'Depuis un pont, éloignez puis rapprochez les talons par petits pas.'],
  deadlift: ['Soulevé de terre roumain avec haltères', 'Reculez les hanches, genoux souples, en gardant les haltères près des jambes.'],
  weightedBridge: ['Pont fessier avec haltère', 'Maintenez un haltère sur les hanches et poussez sur les pieds.'],
  calfRaise: ['Montées sur pointes', 'Montez sur la pointe des pieds puis baissez les talons lentement.'],
  oneCalf: ['Montées sur pointe sur une jambe', 'Soulevez un talon à la fois. Utilisez un mur pour l’équilibre si nécessaire.'],
  weightedCalf: ['Montées sur pointes avec haltères', 'Tenez les haltères sur les côtés et levez les deux talons avec contrôle.'],
  situp: ['Redressement assis', 'Gardez les pieds au sol et relevez le buste sans tirer sur la tête.'],
  deadbug: ['Insecte mort', 'Abaissez le bras et la jambe opposés en stabilisant les côtes et le bassin.'],
  birdDog: ['Extension bras-jambe à quatre pattes', 'Étendez le bras et la jambe opposés sans tourner les hanches.'],
  carry: ['Marche avec haltère d’un côté', 'Marchez avec un haltère d’un côté et gardez les épaules à la même hauteur.'],
  burpee: ['Burpee', 'Posez les mains au sol, reculez les pieds en planche, puis revenez debout.'],
  stepBurpee: ['Burpee sans saut', 'Posez les mains, reculez un pied à la fois, puis avancez les pieds et relevez-vous.'],
  climber: ['Grimpeur', 'En planche haute, ramenez un genou à la fois en gardant les hanches stables.'],
  jack: ['Sauts écartés', 'Atterrissez doucement en écartant puis rapprochant les pieds.'],
  thruster: ['Squat et développé avec haltères', 'Relevez-vous du squat avant de pousser les haltères au-dessus de la tête.'],
  farmers: ['Marche du fermier', 'Marchez droit avec un haltère de chaque côté et les épaules détendues.'],
  bandPullApart: ['Écartement avec élastique', 'Tenez l’élastique à hauteur de poitrine et écartez les mains sans hausser les épaules.'],
  bandCurl: ['Curl avec élastique', 'Debout sur l’élastique, pliez les coudes en gardant les bras immobiles.'],
  bandPress: ['Développé poitrine avec élastique', 'Utilisez un ancrage solide derrière vous à hauteur de poitrine. Poussez vers l’avant puis revenez lentement.'],
  barbellSquat: ['Squat à la barre', 'Utilisez un support sûr avec sécurités réglées. Gaînez le tronc et gardez les genoux dans l’axe des orteils.'],
  barbellDeadlift: ['Soulevé de terre à la barre', 'Gardez la barre près des jambes, gaînez le tronc et relevez-vous en étendant hanches et genoux.'],
  barbellPress: ['Développé couché à la barre', 'Utilisez les sécurités du rack ou un pareur. Descendez la barre avec contrôle, puis poussez.'],
  barbellRow: ['Tirage horizontal à la barre', 'Basculez aux hanches et tirez la barre vers le bas des côtes avec contrôle.'],
  kettlebellGoblet: ['Squat gobelet avec kettlebell', 'Tenez la kettlebell près de la poitrine, descendez confortablement puis relevez-vous.'],
  kettlebellDeadlift: ['Soulevé de terre avec kettlebell', 'Basculez les hanches pour saisir la kettlebell, puis relevez-vous en la gardant près du corps.'],
  pullup: ['Traction', 'Saisissez une barre solidement fixée. Tirez la poitrine vers le haut sans balancer et redescendez avec contrôle.'],
  deadHang: ['Suspension à la barre', 'Saisissez une barre solidement fixée et suspendez-vous avec contrôle pendant une durée confortable.'],
  cableRow: ['Tirage horizontal à la poulie', 'Assis droit, tirez la poignée vers les côtes basses puis tendez les bras lentement.'],
  cableTriceps: ['Extension des triceps à la poulie', 'Gardez les bras près des côtes et tendez les coudes sans vous pencher.'],
  latPulldown: ['Tirage vertical à la poulie', 'Tirez la barre vers le haut de la poitrine et revenez lentement sans balancer.'],
  legPress: ['Presse à cuisses', 'Dos soutenu et pieds posés, poussez avec contrôle sans verrouiller les genoux.'],
  legCurlMachine: ['Flexion des jambes assis', 'Réglez les coussins, puis ramenez les talons vers le bas et l’arrière avec contrôle.'],
  machineChestPress: ['Développé poitrine à la machine', 'Réglez le siège pour placer les poignées à hauteur de poitrine, poussez et revenez lentement.'],
  stepUp: ['Montée sur marche', 'Posez tout le pied sur une marche basse et stable. Relevez-vous puis redescendez lentement.'],
  stabilityBallCurl: ['Flexion des jambes sur ballon', 'Sur le dos, talons sur le ballon, soulevez les hanches et faites rouler le ballon vers vous.'],
};

export function languagePreference() {
  try { return localStorage.getItem('stretch-language') ?? 'device'; } catch { return 'device'; }
}
export function resolveLanguage(choice, device = typeof navigator === 'undefined' ? 'en' : navigator.language) {
  return choice === 'fr' || choice === 'device' && /^fr\b/i.test(device ?? '') ? 'fr' : 'en';
}
export const locale = resolveLanguage(languagePreference()) === 'fr' ? 'fr-FR' : 'en-GB';
export function t(source) {
  return locale === 'fr-FR' && Object.hasOwn(french, source) ? french[source] : source;
}
export function movementName(item) {
  if (!item || item.id?.startsWith('custom-')) return item?.name;
  return locale === 'fr-FR' ? movementTranslations[item.pose ?? item.id]?.[0] ?? item.name : item.name;
}
export function movementCue(item, side, originalCue) {
  const cue = locale === 'fr-FR' && !item.id?.startsWith('custom-')
    ? movementTranslations[item.pose ?? item.id]?.[1] : undefined;
  if (!cue) return originalCue;
  return side ? cue + ' (' + t(side + ' side') + ').' : cue;
}
export function tagsLabel(text) {
  return text.split(/( \+ | & )/).map(part => part === ' & ' && locale === 'fr-FR' ? ' et ' : t(part)).join('');
}
export function translateStatic(doc) {
  if (locale !== 'fr-FR' || !doc.createTreeWalker) return;
  doc.documentElement.lang = 'fr';
  for (const option of doc.querySelectorAll('option:not([value])')) option.value = option.textContent;
  const walker = doc.createTreeWalker(doc.body, 4);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const source = node.nodeValue.trim();
    if (source) node.nodeValue = node.nodeValue.replace(source, t(source));
  }
  for (const element of doc.querySelectorAll('[aria-label], [placeholder], [title]')) {
    for (const attr of ['aria-label', 'placeholder', 'title']) {
      if (element.hasAttribute(attr)) element.setAttribute(attr, t(element.getAttribute(attr)));
    }
  }
  // Native form messages otherwise depend on the browser interface language.
  doc.addEventListener('invalid', event => {
    const field = event.target;
    if (!field.validity || !field.setCustomValidity) return;
    const validity = field.validity;
    if (validity.valueMissing) field.setCustomValidity('Veuillez renseigner ce champ.');
    else if (validity.badInput || validity.typeMismatch) field.setCustomValidity('Saisissez une valeur valide.');
    else if (validity.rangeUnderflow) field.setCustomValidity('Valeur minimale : ' + field.min);
    else if (validity.rangeOverflow) field.setCustomValidity('Valeur maximale : ' + field.max);
    else if (validity.stepMismatch) field.setCustomValidity('Saisissez une valeur autorisée.');
    else if (validity.tooLong) field.setCustomValidity('Le texte est trop long.');
  }, true);
  doc.addEventListener('input', event => event.target.setCustomValidity?.(''), true);
  doc.addEventListener('close', event => {
    for (const field of event.target.querySelectorAll?.('input, select, textarea') ?? []) {
      field.setCustomValidity('');
    }
  }, true);
}

// Verify translation coverage without changing data identifiers.
export function missingMovementTranslations() {
  return [...exercises, ...stretches].filter(item => !movementTranslations[item.pose ?? item.id]).map(item => item.id ?? item.pose);
}
