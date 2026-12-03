CREATE TABLE IF NOT EXISTS message_templates (
    id TEXT PRIMARY KEY,
    channel TEXT NOT NULL,          -- 'email' | 'linkedin' | 'website_form' | 'phone'
    step TEXT NOT NULL,             -- 'first_contact' | 'follow_up_1' | 'follow_up_2' | 'proposal' | 'invite_200' | 'invite_300' | 'voicemail'
    title TEXT NOT NULL,
    subject TEXT NOT NULL DEFAULT '',
    body TEXT NOT NULL,
    max_chars INTEGER,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_by TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS member_template_overrides (
    member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
    template_id TEXT NOT NULL REFERENCES message_templates(id) ON DELETE CASCADE,
    subject TEXT NOT NULL DEFAULT '',
    body TEXT NOT NULL,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (member_id, template_id)
);

-- Modèles initiaux (modifiables par l'admin)
INSERT OR IGNORE INTO message_templates (id, channel, step, title, subject, body, max_chars, sort_order) VALUES
(
    'tpl-email-first-person',
    'email',
    'first_contact',
    '1er contact — Interlocuteur identifié',
    'Partenariat Forum NovaTech CentraleSupélec — {Entreprise}',
    'Bonjour {Prénom},

Étudiant(e) à CentraleSupélec et membre de l''association Genius CentraleSupélec, je me permets de vous contacter au sujet de la prochaine édition du Forum NovaTech, notre salon dédié à l''innovation et au recrutement entre entreprises technologiques et élèves-ingénieurs.

Au regard des activités de {Entreprise}, votre présence auprès de nos étudiants aurait beaucoup de sens pour échanger autour de vos métiers et de vos opportunités (stages, césures, CDI).

Seriez-vous disponible pour un bref échange téléphonique cette semaine afin que je vous présente le format du forum et nos offres exposants ?

Bien cordialement,
{Mon prénom}
Équipe Relations Entreprises — Forum NovaTech (CentraleSupélec)',
    NULL,
    10
),
(
    'tpl-email-first-generic',
    'email',
    'first_contact',
    '1er contact — Adresse générique',
    'Demande de mise en relation — Forum NovaTech CentraleSupélec × {Entreprise}',
    'Bonjour,

Étudiant(e) à CentraleSupélec et membre de l''équipe organisatrice du Forum NovaTech (salon entreprises & startups de CentraleSupélec), je souhaiterais entrer en contact avec la personne en charge des relations écoles ou du recrutement junior chez {Entreprise}.

Nous serions ravis de lui présenter notre prochaine édition et les modalités de participation pour rencontrer nos élèves-ingénieurs.

Auriez-vous l''amabilité de transmettre ce message au bon interlocuteur ou de m''indiquer ses coordonnées ?

En vous remerciant par avance,
{Mon prénom}
Équipe Relations Entreprises — Forum NovaTech (CentraleSupélec)',
    NULL,
    20
),
(
    'tpl-email-followup-1',
    'email',
    'follow_up_1',
    'Relance #1 (J+7)',
    'Re: Partenariat Forum NovaTech CentraleSupélec — {Entreprise}',
    'Bonjour {Prénom},

Je me permets de revenir vers vous suite à mon message de la semaine dernière concernant la participation de {Entreprise} au Forum NovaTech de CentraleSupélec.

Les emplacements exposants commencent à être attribués et nous serions ravis de compter {Entreprise} parmi nos partenaires cette année.

Avez-vous quelques minutes cette semaine pour en discuter par téléphone, ou préférez-vous que je vous transmette directement notre plaquette de présentation ?

Bien cordialement,
{Mon prénom}
Équipe Relations Entreprises — Forum NovaTech (CentraleSupélec)',
    NULL,
    30
),
(
    'tpl-email-followup-2',
    'email',
    'follow_up_2',
    'Relance #2 / Dernière relance (J+14)',
    'Clôture des inscriptions exposants — Forum NovaTech × {Entreprise}',
    'Bonjour {Prénom},

Sauf erreur de ma part, je n''ai pas encore eu de retour de votre part concernant le Forum NovaTech de CentraleSupélec.

Nous finalisons actuellement la liste des entreprises participantes. Si le sujet relève d''un autre interlocuteur au sein de {Entreprise}, n''hésitez pas à me l''indiquer afin que je ne vous sollicite pas inutilement.

Dans l''attente de votre retour, je vous souhaite une excellente journée.

Bien cordialement,
{Mon prénom}
Équipe Relations Entreprises — Forum NovaTech (CentraleSupélec)',
    NULL,
    40
),
(
    'tpl-email-proposal',
    'email',
    'proposal',
    'Envoi de plaquette / Proposition commerciale',
    'Plaquette & offres exposants — Forum NovaTech CentraleSupélec',
    'Bonjour {Prénom},

Merci encore pour notre échange. Comme convenu, vous trouverez en pièce jointe la plaquette de présentation du Forum NovaTech ainsi que le détail de nos formules exposants.

N''hésitez pas à me faire part des questions éventuelles de votre équipe ou du format de stand que vous envisageriez pour {Entreprise}.

Je reste à votre entière disposition pour en discuter.

Bien cordialement,
{Mon prénom}
Équipe Relations Entreprises — Forum NovaTech (CentraleSupélec)',
    NULL,
    50
),
(
    'tpl-linkedin-200',
    'linkedin',
    'invite_200',
    'Note d''invitation — 200 caractères',
    '',
    'Bonjour {Prénom}, étudiant à CentraleSupélec, j''organise le Forum NovaTech et serais ravi d''échanger avec vous sur une présence de {Entreprise} auprès de nos élèves-ingénieurs. Bien à vous, {Mon prénom}',
    200,
    60
),
(
    'tpl-linkedin-300',
    'linkedin',
    'invite_300',
    'Note d''invitation — 300 caractères',
    '',
    'Bonjour {Prénom}, étudiant(e) à CentraleSupélec et membre de l''équipe du Forum NovaTech, je souhaiterais échanger avec vous au sujet d''une participation de {Entreprise} à notre prochain salon recrutement & innovation sur le campus Paris-Saclay. Au plaisir d''échanger, {Mon prénom}',
    300,
    70
),
(
    'tpl-linkedin-dm',
    'linkedin',
    'first_contact',
    'Message direct (1er échange)',
    '',
    'Bonjour {Prénom},

Merci pour l''ajout ! Je me permets de vous écrire dans le cadre de l''organisation du Forum NovaTech à CentraleSupélec, qui réunit chaque année des entreprises technologiques et nos élèves-ingénieurs autour de leurs opportunités de stages, césures et CDI.

Au vu des projets menés par {Entreprise}, votre participation intéresserait beaucoup nos étudiants. Seriez-vous disponible pour un rapide appel cette semaine ou préférez-vous recevoir notre plaquette par email ?

Bonne journée,
{Mon prénom}',
    NULL,
    80
),
(
    'tpl-linkedin-followup',
    'linkedin',
    'follow_up_1',
    'Relance LinkedIn (J+7)',
    '',
    'Bonjour {Prénom}, je me permets de remonter mon message précédent concernant le Forum NovaTech de CentraleSupélec. Seriez-vous le bon interlocuteur chez {Entreprise} pour ce sujet, ou pouvez-vous m''orienter vers la personne en charge des relations écoles ? Merci d''avance, {Mon prénom}',
    NULL,
    90
),
(
    'tpl-webform-first',
    'website_form',
    'first_contact',
    'Message formulaire de contact',
    'Partenariat Forum NovaTech CentraleSupélec — {Entreprise}',
    'Bonjour,

Étudiant(e) à CentraleSupélec et membre de l''équipe organisatrice du Forum NovaTech (salon entreprises et startups sur le campus Paris-Saclay), je souhaiterais entrer en contact avec la personne en charge des relations écoles ou du recrutement au sein de {Entreprise}.

Nous serions ravis de lui présenter la prochaine édition du forum ainsi que les modalités de participation pour rencontrer nos élèves-ingénieurs.

Vous pouvez me recontacter directement par email à l''adresse {Mon email}.

Cordialement,
{Mon prénom} — Forum NovaTech (CentraleSupélec)',
    NULL,
    100
),
(
    'tpl-phone-script',
    'phone',
    'first_contact',
    'Trame d''appel / Passage barrage secrétaire',
    '',
    '1. ACCROCHE
« Bonjour, {Mon prénom}, étudiant(e) à CentraleSupélec. Je vous appelle dans le cadre de l''organisation du Forum NovaTech, le salon recrutement et innovation de l''école. »

2. DEMANDE D''ORIENTATION
« Je souhaiterais parler à la personne en charge des relations écoles ou du recrutement ingénieurs chez {Entreprise} ({Prénom} {Nom}). Est-elle disponible ? »

3. SI INDISPONIBLE / BARRAGE
« Pourriez-vous me communiquer son adresse email directe ou le meilleur créneau pour la rappeler ? »

4. SI EN LIGNE (PITCH 15 SEC)
« Nous organisons la prochaine édition du Forum NovaTech sur le campus de CentraleSupélec et souhaitons inviter {Entreprise} à rencontrer nos élèves-ingénieurs (stages, césures, CDI). Puis-je vous envoyer la plaquette et convenir d''un point de 10 minutes ? »',
    NULL,
    110
),
(
    'tpl-phone-voicemail',
    'phone',
    'voicemail',
    'Message vocal (répondeur)',
    '',
    'Bonjour {Prénom}, {Mon prénom} à l''appareil, étudiant(e) à CentraleSupélec et membre de l''équipe du Forum NovaTech. Je vous appelais pour échanger au sujet d''une participation de {Entreprise} à notre prochain salon recrutement sur le campus Paris-Saclay. Je vous envoie un email dans la foulée avec notre plaquette, et reste joignable au besoin. Très bonne journée à vous.',
    NULL,
    120
);
