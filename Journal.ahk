#Requires AutoHotkey v2.0
#SingleInstance Force
#Include Lib\WebView2\WebView2.ahk
#Include *i <OCR>                 ; optionnel : lecture de capture d'écran (Lib\OCR.ahk)

; ─────────────────────────────────────────────────────────────
;  Compagnon – Phase 2
;  AutoHotkey : fenêtre, sauvegarde sur disque, réglages, accès en ligne (Almanax)
;  L'interface (ui\) fait le reste et dialogue avec ce script par messages texte.
; ─────────────────────────────────────────────────────────────

DossierData := A_ScriptDir "\data"
FichierEtat := DossierData "\journal.json"
FichierReglages := DossierData "\reglages.ini"
FichierDonjons := DossierData "\donjons.json"   ; données du jeu (importées), séparées de ta progression
FichierQuetes := DossierData "\quetes.json"     ; quêtes et succès de quêtes (importés)
FichierRecettes := DossierData "\recettes.json"   ; recettes de l'Atelier, gardées après leur premier téléchargement
importEnCours := false
DossierSauvegardes := DossierData "\sauvegardes"            ; copies datées de ta progression (une par jour) et copies de sécurité
FichierJournalErreurs := DossierData "\journal-erreurs.log"   ; problèmes rencontrés par Compagnon (utile pour comprendre un bug)
if !DirExist(DossierData)
    DirCreate(DossierData)
OnError(JournaliserErreurAHK)
Journaliser("Démarrage : AutoHotkey " A_AhkVersion ", Windows " A_OSVersion ", dossier " A_ScriptDir)
CreerReglagesParDefaut()
SauvegardeDuJour()
RangerDossierChallenges()

; icône de l'application (barre des tâches, barre de titre, zone de notification)
if FileExist(A_ScriptDir "\assets\dofus.ico")
    try TraySetIcon(A_ScriptDir "\assets\dofus.ico")
A_IconTip := "Compagnon"

; Fermeture : quitte, ou réduit dans la zone de notification si l'utilisateur l'a demandé (Paramètres > Fenêtre)
reduireZone := (IniRead(FichierReglages, "fenetre", "reduire_zone", "0") = "1")
RaccourciDemarrage := A_Startup "\Compagnon.lnk"      ; raccourci dans le dossier Démarrage de Windows
A_TrayMenu.Delete()
A_TrayMenu.Add("Ouvrir Compagnon", RestaurerPrincipale)
A_TrayMenu.Add("Ouvrir la capture du groupe", OuvrirCaptureGroupe)
A_TrayMenu.Add("Quitter", (*) => ExitApp())
A_TrayMenu.Default := "Ouvrir Compagnon"
A_TrayMenu.ClickCount := 1          ; un simple clic sur l'icône rouvre la fenêtre

wvc := ""
wv := ""
fenChasse := ""      ; fenêtre détachée de la chasse au trésor (créée à la demande)
wvcChasse := ""
wvChasse := ""
gestChasse := ""
fenSolution := ""    ; fenêtre détachée « Solution de quête » (créée à la demande)
wvcSolution := ""
wvSolution := ""
gestSolution := ""
fenConfirm := ""      ; fenêtre de confirmation des changements du groupe (créée à la demande)
popupsNotif := []    ; notifications affichées en ce moment (petites fenêtres en bas à droite de l'écran)
fenPastille := ""    ; pastille de capture (petite fenêtre déplaçable au premier plan, créée à la demande)
wvcPastille := ""
wvPastille := ""
gestPastille := ""
dernierJeu := 0      ; dernière fenêtre de Dofus qui a été active : la seule que la pastille accepte de capturer
dernierActif := 0    ; dernière fenêtre active qui n'est pas Compagnon (Dofus ou non)
solutionPrete := false
fenDopeuls := ""       ; fenêtre détachée « Chasse aux Dopeuls » (créée à la demande)
wvcDopeuls := ""
wvDopeuls := ""
gestDopeuls := ""
pretDopeuls := false
chargeDopeuls := ""
fenMoisson := ""       ; fenêtre détachée « Éternelle moisson » (créée à la demande)
wvcMoisson := ""
wvMoisson := ""
gestMoisson := ""
pretMoisson := false
chargeMoisson := ""
chargeSolution := ""

main := Gui("+Resize +MinSize1100x720", "Compagnon")
main.BackColor := "2B1A0E"
main.OnEvent("Close", FermerPrincipale)
main.OnEvent("Size", Redimensionner)
main.Show("w" Min(1560, A_ScreenWidth - 80) " h" Min(960, A_ScreenHeight - 120))

wvc := WebView2.create(main.Hwnd)
wv := wvc.CoreWebView2
gestionnaire := WebView2.Handler(MessageRecu)   ; on garde la référence pour qu'il reste actif
wv.add_WebMessageReceived(gestionnaire)         ; messages envoyés par l'interface
try wv.Settings.IsWebMessageEnabled := true
wv.Navigate(CheminVersUrl(A_ScriptDir "\ui\index.html"))
if (IniRead(FichierReglages, "pastille", "actif", "0") = "1")
    SetTimer(OuvrirPastille, -2500)
wvc.Fill()

; F5 recharge l'interface pendant que tu modifies le HTML/CSS
#HotIf WinActive("ahk_id " main.Hwnd)
F5:: wv.Reload()
#HotIf

Redimensionner(fenetre, etat, largeur, hauteur) {
    if (etat = -1 || !IsObject(wvc))
        return
    wvc.Fill()
}

FermerPrincipale(*) {
    static prevenu := false
    if !reduireZone {
        ExitApp()
        return
    }
    main.Hide()
    if !prevenu {
        prevenu := true
        try TrayTip("Compagnon reste actif dans la zone de notification. Clique sur son icône pour le rouvrir.", "Compagnon")
    }
    return 1        ; on masque au lieu de fermer
}

RestaurerPrincipale(*) {
    main.Show()
    try WinActivate("ahk_id " main.Hwnd)
}

; Lancement avec Windows : on crée ou on supprime un raccourci dans le dossier Démarrage de l'utilisateur
ReglerDemarrage(valeur) {
    try {
        if (valeur = "1") {
            cible := A_IsCompiled ? A_ScriptFullPath : A_AhkPath
            args := A_IsCompiled ? "" : '"' A_ScriptFullPath '"'
            icone := FileExist(A_ScriptDir "\assets\dofus.ico") ? A_ScriptDir "\assets\dofus.ico" : ""
            FileCreateShortcut(cible, RaccourciDemarrage, A_ScriptDir, args, "Compagnon", icone)
        } else if FileExist(RaccourciDemarrage) {
            FileDelete(RaccourciDemarrage)
        }
    } catch as e {
        MsgBox("Impossible de modifier le lancement au démarrage :`n" e.Message)
    }
    Envoyer('{"type":"demarrage-etat","actif":' (FileExist(RaccourciDemarrage) ? "true" : "false") '}')
}

ReglerZone(valeur) {
    global reduireZone
    reduireZone := (valeur = "1")
    try IniWrite(reduireZone ? "1" : "0", FichierReglages, "fenetre", "reduire_zone")
}

CheminVersUrl(chemin) => "file:///" StrReplace(chemin, "\", "/")

; ── Dialogue avec l'interface ────────────────────────────────

LireMessage(params) {
    arg := params[params.Length]
    if IsInteger(arg) {
        ; adresse brute : on lit le texte directement (méthode n°5 de l'interface COM)
        ComCall(5, arg, "ptr*", &adresse := 0)
        msg := StrGet(adresse, "UTF-16")
        DllCall("ole32\CoTaskMemFree", "ptr", adresse)
        return msg
    }
    return arg.TryGetWebMessageAsString()
}

MessageRecu(params*) {
    try {
        arg := params[params.Length]
        if IsInteger(arg) {
            ; adresse brute : on lit le texte directement (méthode n°5 de l'interface COM)
            ComCall(5, arg, "ptr*", &adresse := 0)
            msg := StrGet(adresse, "UTF-16")
            DllCall("ole32\CoTaskMemFree", "ptr", adresse)
        } else {
            msg := arg.TryGetWebMessageAsString()
        }
        if (msg = "charger")
            Envoyer(ConstruireInit())
        else if (SubStr(msg, 1, 7) = "sauver:")
            Sauver(SubStr(msg, 8))
        else if (SubStr(msg, 1, 8) = "almanax:")
            TraiterAlmanax(SubStr(msg, 9))
        else if (SubStr(msg, 1, 6) = "notif:")
            Notifier(SubStr(msg, 7))
        else if (SubStr(msg, 1, 7) = "icones:")
            TelechargerIcones(SubStr(msg, 8))
        else if (SubStr(msg, 1, 7) = "images:")
            TelechargerImagesMonstres(SubStr(msg, 8), false)
        else if (SubStr(msg, 1, 14) = "images-ranger:")
            RangerAnciennesImages(SubStr(msg, 15))
        else if (SubStr(msg, 1, 12) = "images-etat:")
            CompterImagesManquantes(SubStr(msg, 13))
        else if (SubStr(msg, 1, 15) = "images-sousrep:")
            RangerImagesParType(SubStr(msg, 16))
        else if (SubStr(msg, 1, 13) = "images-force:")
            TelechargerImagesMonstres(SubStr(msg, 14), true)
        else if (msg = "capture")
            LireCapture()
        else if (SubStr(msg, 1, 10) = "confirmer:")
            SetTimer(ConfirmerGroupe.Bind(SubStr(msg, 11)), -20)
        else if (SubStr(msg, 1, 9) = "pastille:")
            SetTimer(ReglerPastille.Bind(SubStr(msg, 10)), -20)   ; hors du gestionnaire de messages : la création de WebView2 y reste bloquée
        else if (SubStr(msg, 1, 7) = "chasse:")
            ChercherChasse(SubStr(msg, 8), wv)
        else if (SubStr(msg, 1, 15) = "detacher-chasse")
            SetTimer(OuvrirChasse.Bind(SubStr(msg, 17)), -20)   ; hors du gestionnaire de messages : la création de WebView2 y reste bloquée
        else if (SubStr(msg, 1, 18) = "reglage-demarrage:")
            ReglerDemarrage(SubStr(msg, 19))
        else if (SubStr(msg, 1, 13) = "reglage-zone:")
            ReglerZone(SubStr(msg, 14))
        else if (SubStr(msg, 1, 16) = "solution-ouvrir:")
            MemoriserSolution(SubStr(msg, 17))
        else if (SubStr(msg, 1, 14) = "solution-sync:")
            SynchroSolution(SubStr(msg, 15))
        else if (SubStr(msg, 1, 15) = "dopeuls-ouvrir:")
            MemoriserDopeuls(SubStr(msg, 16))
        else if (SubStr(msg, 1, 13) = "dopeuls-sync:")
            SynchroDopeuls(SubStr(msg, 14))
        else if (SubStr(msg, 1, 15) = "moisson-ouvrir:")
            MemoriserMoisson(SubStr(msg, 16))
        else if (SubStr(msg, 1, 13) = "moisson-sync:")
            SynchroMoisson(SubStr(msg, 14))
        else if (SubStr(msg, 1, 9) = "importer:")
            Importer(SubStr(msg, 10))
        else if (SubStr(msg, 1, 12) = "referentiel:")
            EcrireAtomique(FichierDonjons, SubStr(msg, 13))
        else if (SubStr(msg, 1, 11) = "quetes-ref:")
            {
                EcrireAtomique(FichierQuetes, SubStr(msg, 12))
                Envoyer('{"type":"quetes-ecrit","octets":' FileGetSize(FichierQuetes) '}')
            }
        else if (InStr(msg, "liste-export:") = 1)
            ExporterListeAtelier(SubStr(msg, 14))
        else if (msg = "liste-import")
            ImporterListeAtelier()
        else if (InStr(msg, "recettes-ref:") = 1)
            EcrireAtomique(FichierRecettes, SubStr(msg, 14))
        else if (SubStr(msg, 1, 8) = "journal:")
            Journaliser("Interface : " SubStr(msg, 9))
        else if (msg = "ouvrir-journal")
            OuvrirJournalErreurs()
        else if (msg = "copier-journal")
            CopierJournalErreurs()
        else if (msg = "ouvrir-data")
            OuvrirDossierData()
        else if (msg = "sauvegardes-liste")
            ListerSauvegardes()
        else if (msg = "export-donnees")
            ExporterDonnees()
        else if (msg = "import-donnees")
            ImporterDonnees()
        else if (msg = "copie-securite")
            CopieDeSecurite()
        else if (InStr(msg, "sauvegarde-restaurer:") = 1)
            RestaurerSauvegarde(SubStr(msg, 22))
    } catch as e {
        Journaliser("Liaison avec l'interface : " e.Message " | " e.What " ligne " e.Line)
        MsgBox("Erreur de liaison avec l'interface :`n" e.Message "`n`nDans : " e.What " (ligne " e.Line ")")
    }
}

; Notification : petite fenêtre propre à Compagnon, affichée en bas à droite de l'écran, au-dessus de tout (même du jeu) et visible
; même quand l'application est réduite. Elle ne prend jamais le focus et ne rouvre jamais Compagnon : un clic la ferme simplement.
; Format du paramètre : « titre|texte ».
Notifier(param) {
    p := InStr(param, "|")
    titre := p ? SubStr(param, 1, p - 1) : "Compagnon"
    texte := p ? SubStr(param, p + 1) : param
    try AfficherPopup(titre, texte)
    catch
        try TrayTip(texte, titre)     ; secours si la fenêtre ne peut pas être créée
}

AfficherPopup(titre, texte) {
    global popupsNotif
    largeur := 360
    g := Gui("+AlwaysOnTop -Caption +ToolWindow +Border +E0x08000000", "Compagnon - Notification")   ; E0x08000000 : WS_EX_NOACTIVATE
    g.BackColor := "2B1A0E"
    g.MarginX := 14
    g.MarginY := 10
    g.SetFont("s10 bold cD9B25F", "Segoe UI")
    t1 := g.Add("Text", "+0x100 w" (largeur - 28), titre)       ; +0x100 : SS_NOTIFY, pour recevoir le clic
    g.SetFont("s9 norm cF1E6C8", "Segoe UI")
    t2 := g.Add("Text", "+0x100 y+4 w" (largeur - 28), texte)
    fermer := FermerPopup.Bind(g)
    t1.OnEvent("Click", fermer)
    t2.OnEvent("Click", fermer)
    g.OnEvent("Close", fermer)
    g.Show("NoActivate Hide w" largeur)
    popupsNotif.Push(g)
    PlacerPopups()
    SetTimer(fermer, -10000)
}

FermerPopup(g, *) {
    global popupsNotif
    for i, x in popupsNotif {
        if (x = g) {
            popupsNotif.RemoveAt(i)
            break
        }
    }
    try g.Destroy()
    PlacerPopups()
}

; empile les notifications en bas à droite de la zone de travail (au-dessus de la barre des tâches), la plus récente en bas
PlacerPopups() {
    global popupsNotif
    MonitorGetWorkArea(MonitorGetPrimary(), &gauche, &haut, &droite, &bas)
    y := bas - 12
    i := popupsNotif.Length
    while (i >= 1) {
        g := popupsNotif[i]
        try {
            g.GetPos(, , &w, &h)
            y -= h
            g.Show("NoActivate x" (droite - w - 12) " y" y)
            y -= 8
        }
        i -= 1
    }
}

Envoyer(texte, cible := "") {
    if !IsObject(cible)
        cible := wv
    cible.PostWebMessageAsString(texte)
}

ConstruireInit() {
    etat := ""
    if FileExist(FichierEtat)
        etat := Trim(FileRead(FichierEtat, "UTF-8"))
    if (SubStr(etat, 1, 1) != "{")
        etat := "null"
    quotidien := RegExReplace(IniRead(FichierReglages, "resets", "quotidien", "07:00"), "[^0-9:]")
    hebdoJour := RegExReplace(IniRead(FichierReglages, "resets", "hebdo_jour", "2"), "[^0-9]")
    hebdoHeure := RegExReplace(IniRead(FichierReglages, "resets", "hebdo_heure", "10:00"), "[^0-9:]")
    almHeure := RegExReplace(IniRead(FichierReglages, "almanax", "heure", "00:00"), "[^0-9:]")
    langue := RegExReplace(IniRead(FichierReglages, "almanax", "langue", "fr"), "[^a-z]")
    donjons := ""
    if FileExist(FichierDonjons)
        donjons := Trim(FileRead(FichierDonjons, "UTF-8"))
    if (SubStr(donjons, 1, 1) != "{")
        donjons := "null"
    quetes := ""
    if FileExist(FichierQuetes)
        quetes := Trim(FileRead(FichierQuetes, "UTF-8"))
    if (SubStr(quetes, 1, 1) != "{")
        quetes := "null"
    recettes := ""
    if FileExist(FichierRecettes)
        recettes := Trim(FileRead(FichierRecettes, "UTF-8"))
    if (SubStr(recettes, 1, 1) != "{")
        recettes := "null"
    return '{"type":"init","reglages":{"quotidien":"' quotidien '","hebdoJour":' (hebdoJour = "" ? 2 : hebdoJour)
        . ',"hebdoHeure":"' hebdoHeure '","almanaxHeure":"' almHeure '","langue":"' langue '","reduireZone":' (reduireZone ? "true" : "false") ',"lancerDemarrage":' (FileExist(RaccourciDemarrage) ? "true" : "false") ',"pastille":' (IniRead(FichierReglages, "pastille", "actif", "0") = "1" ? "true" : "false") '},"etat":' etat ',"donjons":' donjons ',"quetes":' quetes ',"recettes":' recettes '}'
}

; ── Sauvegarde ───────────────────────────────────────────────

Sauver(json) {
    try {
        tmp := FichierEtat ".tmp"
        f := FileOpen(tmp, "w", "UTF-8-RAW")
        f.Write(json)
        f.Close()
        if FileExist(FichierEtat)
            FileCopy(FichierEtat, FichierEtat ".bak", 1)
        FileMove(tmp, FichierEtat, 1)
        Envoyer('{"type":"sauve"}')
    } catch as e {
        Journaliser("Sauvegarde de la progression impossible : " e.Message)
        MsgBox("La sauvegarde a échoué :`n" e.Message)
    }
}

CreerReglagesParDefaut() {
    if FileExist(FichierReglages)
        return
    IniWrite("07:00", FichierReglages, "resets", "quotidien")
    IniWrite("2", FichierReglages, "resets", "hebdo_jour")      ; 0 = dimanche, 1 = lundi, 2 = mardi ... 6 = samedi
    IniWrite("10:00", FichierReglages, "resets", "hebdo_heure")
    IniWrite("00:00", FichierReglages, "almanax", "heure")      ; heure à laquelle l'Almanax change de jour
    IniWrite("fr", FichierReglages, "almanax", "langue")
}

; ── Almanax en ligne ─────────────────────────────────────────

TraiterAlmanax(dates) {
    d := StrSplit(dates, "|")
    if (d.Length < 2)
        return
    jour := RecupererAlmanax(d[1])
    demain := RecupererAlmanax(d[2])
    Envoyer('{"type":"almanax","dates":["' d[1] '","' d[2] '"],"jour":' jour ',"demain":' demain '}')
}

RecupererAlmanax(date) {
    if !RegExMatch(date, "^(\d{4})-(\d{2})-(\d{2})$", &m)
        return "null"
    ; 1) DofusDB : une entrée par jour de l'année (dates « JJ/MM/* »), avec l'objet d'offrande et son image
    texte := RequeteJson("https://api.dofusdb.fr/almanax?dates=" m[3] "%2F" m[2] "%2F*&%24limit=1")
    if InStr(texte, '"itemIds"')
        return texte
    ; 2) secours : Dofusdude
    langue := RegExReplace(IniRead(FichierReglages, "almanax", "langue", "fr"), "[^a-z]")
    texte := RequeteJson("https://api.dofusdu.de/dofus3/v1/" langue "/almanax/" date)
    return (SubStr(texte, 1, 1) = "{") ? texte : "null"
}
RequeteJson(url) {
    try {
        whr := ComObject("WinHttp.WinHttpRequest.5.1")
        whr.SetTimeouts(5000, 5000, 8000, 8000)
        whr.Open("GET", url, false)
        whr.SetRequestHeader("Accept", "application/json")
        whr.Send()
        if (whr.Status != 200)
            return ""
        return Trim(LireUtf8(whr))
    } catch {
        return ""
    }
}

LireUtf8(whr) {
    try {
        flux := ComObject("ADODB.Stream")
        flux.Type := 1
        flux.Mode := 3
        flux.Open()
        flux.Write(whr.ResponseBody)
        flux.Position := 0
        flux.Type := 2
        flux.Charset := "utf-8"
        texte := flux.ReadText()
        flux.Close()
        return texte
    } catch {
        return whr.ResponseText
    }
}

; ── Import des donjons et des succès (base communautaire DofusDB) ──

Importer(param) {
    global importEnCours
    if importEnCours {
        Journaliser("Import « " SubStr(param, 1, 60) " » ignoré : un autre import est déjà en cours")
        return
    }
    importEnCours := true
    genre := ""
    debutImport := A_TickCount
    Journaliser("Import demandé : " SubStr(param, 1, 60) (StrLen(param) > 60 ? "…" : ""))
    try {
        if (param = "donjons") {
            genre := "donjons"
            ImporterPages(genre, "https://api.dofusdb.fr/dungeons")
        } else if (param = "repetables") {
            genre := "repetables"
            ImporterPages(genre, "https://api.dofusdb.fr/quests?repeatType%5B%24gt%5D=0")
        } else if (param = "avismap") {
            genre := "avismap"
            ImporterPages(genre, "https://api.dofusdb.fr/items?startLegendaryTreasureHunt%5B%24gt%5D=0&%24select%5B%5D=id&%24select%5B%5D=name&%24select%5B%5D=startLegendaryTreasureHunt&%24select%5B%5D=description&lang=fr")
        } else if (param = "avisbounty") {
            ; monstres d'avis de recherche : on ne veut que leur image (si l'API refuse ce filtre, on continue sans)
            genre := "avisbounty"
            try ImporterPages(genre, "https://api.dofusdb.fr/monsters?isBounty=true&%24select%5B%5D=id&%24select%5B%5D=name&%24select%5B%5D=subareas&%24select%5B%5D=img&%24select%5B%5D=gfxId&%24select%5B%5D=look&lang=fr", 400)
        } else if RegExMatch(param, "^avisslug:([A-Za-z0-9%_.~|\-]+)$", &ms) {
            ; un monstre d'avis à la fois, retrouvé par son « slug » (nom sans accents, avec des espaces)
            genre := "avisslug"
            for sl in StrSplit(ms[1], "|") {
                if (sl = "")
                    continue
                try ImporterPages(genre, "https://api.dofusdb.fr/monsters?slug.fr=" sl "&%24select%5B%5D=id&%24select%5B%5D=name&%24select%5B%5D=subareas&%24select%5B%5D=img&%24select%5B%5D=gfxId&%24select%5B%5D=look&lang=fr", 20)
                Sleep(30)
            }
        } else if RegExMatch(param, "^avisnom:([A-Za-z0-9%_.~|\-]+)$", &mn) {
            ; dernier recours : monstre d'avis retrouvé par son nom exact
            genre := "avisnom"
            for nm in StrSplit(mn[1], "|") {
                if (nm = "")
                    continue
                try ImporterPages(genre, "https://api.dofusdb.fr/monsters?name.fr=" nm "&%24select%5B%5D=id&%24select%5B%5D=name&%24select%5B%5D=subareas&%24select%5B%5D=img&%24select%5B%5D=gfxId&%24select%5B%5D=look&lang=fr", 20)
                Sleep(30)
            }
        } else if (param = "avisfrag") {
            genre := "avisfrag"
            ImporterPages(genre, "https://api.dofusdb.fr/items?typeId=175&%24select%5B%5D=id&%24select%5B%5D=name&%24select%5B%5D=recipeIds&%24select%5B%5D=dropMonsterIds&%24select%5B%5D=dropSubAreaIds&lang=fr")
        } else if RegExMatch(param, "^avisdrop:([\d,]+)$", &md) {
            ; monstres dont la table de drop contient l'un des fragments (si l'API refuse cette requête, on continue avec les monstres cités par les fragments)
            genre := "avisdrop"
            lot := ""
            n := 0
            for id in StrSplit(md[1], ",") {
                if !RegExMatch(id, "^\d+$")
                    continue
                lot .= "&drops.objectId%5B%24in%5D%5B%5D=" id
                n += 1
                if (n = 20) {
                    try ImporterPages(genre, "https://api.dofusdb.fr/monsters?" SubStr(lot, 2) "&%24select%5B%5D=id&%24select%5B%5D=name&%24select%5B%5D=drops&%24select%5B%5D=subareas&%24select%5B%5D=img&%24select%5B%5D=gfxId&%24select%5B%5D=look&lang=fr", 300)
                    lot := ""
                    n := 0
                }
            }
            if (n > 0)
                try ImporterPages(genre, "https://api.dofusdb.fr/monsters?" SubStr(lot, 2) "&%24select%5B%5D=id&%24select%5B%5D=name&%24select%5B%5D=drops&%24select%5B%5D=subareas&%24select%5B%5D=img&%24select%5B%5D=gfxId&%24select%5B%5D=look&lang=fr", 300)
        } else if RegExMatch(param, "^(cpanoplies|cpanoexact):([A-Za-z0-9%_.~\-]+)$", &mp) {
            ; Atelier : panoplies (ensembles d'objets) dont le nom correspond (cpanoplies : motif, cpanoexact : nom exact)
            genre := "cpanoplies"
            filtre := (mp[1] = "cpanoplies") ? "name.fr%5B%24regex%5D=" : "name.fr="
            ImporterPages(genre, "https://api.dofusdb.fr/item-sets?" filtre mp[2] "&%24select%5B%5D=id&%24select%5B%5D=name&%24select%5B%5D=items&%24select%5B%5D=level", 300)
        } else if RegExMatch(param, "^(crecherche|crexact):([A-Za-z0-9%_.~\-]+)$", &mc) {
            ; liste de courses de craft : recettes dont le nom de l'objet correspond (crecherche : motif, crexact : nom exact)
            genre := "crecherche"
            filtre := (mc[1] = "crecherche") ? "resultName.fr%5B%24regex%5D=" : "resultName.fr="
            ImporterPages(genre, "https://api.dofusdb.fr/recipes?" filtre mc[2] "&%24select%5B%5D=id&%24select%5B%5D=resultName&%24select%5B%5D=resultLevel&%24select%5B%5D=jobId", 300)
        } else if RegExMatch(param, "^(crtout|cpanotout|cbesti|cotypes|cobjets|cjobs|cskills|cprotect):", &mt) {
            ; Atelier : toutes les recettes (crtout) puis toutes les panoplies (cpanotout), par grandes pages
            genre := mt[1]
            if (genre = "crtout")
                ImporterPages(genre, "https://api.dofusdb.fr/recipes", 0, 100)
            else if (genre = "cotypes")
                ImporterPages(genre, "https://api.dofusdb.fr/item-types?%24select%5B%5D=id&%24select%5B%5D=name&%24select%5B%5D=superTypeId", 0, 100)
            else if (genre = "cprotect")
                ImporterPages(genre, "https://api.dofusdb.fr/monsters?race%5B%24in%5D%5B%5D=62&race%5B%24in%5D%5B%5D=63&race%5B%24in%5D%5B%5D=64&race%5B%24in%5D%5B%5D=65&race%5B%24in%5D%5B%5D=66&%24select%5B%5D=id&%24select%5B%5D=name&%24select%5B%5D=race&%24select%5B%5D=drops&lang=fr", 0, 100)
            else if (genre = "cjobs")
                ImporterPages(genre, "https://api.dofusdb.fr/jobs", 0, 100)
            else if (genre = "cskills")
                ImporterPages(genre, "https://api.dofusdb.fr/skills", 0, 100)
            else if (genre = "cobjets")
                ImporterPages(genre, "https://api.dofusdb.fr/items?%24select%5B%5D=id&%24select%5B%5D=typeId&%24select%5B%5D=iconId&%24select%5B%5D=img", 0, 100)
            else if (genre = "cbesti")
                ImporterPages(genre, "https://api.dofusdb.fr/monsters?%24select%5B%5D=id&%24select%5B%5D=name&%24select%5B%5D=img&%24select%5B%5D=gfxId&%24select%5B%5D=look&%24select%5B%5D=isBoss&%24select%5B%5D=isMiniBoss", 0, 100)
            else
                ImporterPages(genre, "https://api.dofusdb.fr/item-sets?%24select%5B%5D=id&%24select%5B%5D=name&%24select%5B%5D=items&%24select%5B%5D=level", 0, 100)
        } else if (param = "categories") {
            genre := "categories"
            ImporterPages(genre, "https://api.dofusdb.fr/achievement-categories")
        } else if RegExMatch(param, "^(succes|defis|monstres|qsucces|quetes|qmonstres|qpnj|qobjets|avismon|avisss|msucces|mzones|crecettes|cdrops|cmonstres|aobjets):", &mg) {
            genre := mg[1]
            point := (genre = "succes" || genre = "qsucces" || genre = "msucces") ? "achievements" : (genre = "defis") ? "challenges" : (genre = "quetes") ? "quests" : (genre = "qmonstres") ? "monsters" : (genre = "qpnj") ? "npcs" : (genre = "qobjets") ? "items" : (genre = "crecettes") ? "recipes" : (genre = "cdrops" || genre = "aobjets") ? "items" : (genre = "avisss" || genre = "mzones") ? "subareas" : "monsters"
            ; (quêtes : réponse complète, avec étapes et objectifs, pour afficher la solution)
            choix := ""
            ; avis de recherche : on ne garde que le nécessaire (les fiches de monstres complètes sont très lourdes)
            if (genre = "avismon")
                choix := "&%24select%5B%5D=id&%24select%5B%5D=name&%24select%5B%5D=drops&%24select%5B%5D=subareas&%24select%5B%5D=img&%24select%5B%5D=gfxId&%24select%5B%5D=look&lang=fr"
            else if (genre = "avisss" || genre = "mzones")
                choix := "&%24select%5B%5D=id&%24select%5B%5D=name&lang=fr"
            if (genre = "mzones")
                choix := "&%24select%5B%5D=id&%24select%5B%5D=name&%24select%5B%5D=dungeonId&lang=fr"
            ; Atelier : monstres qui dropent une ressource (cdrops : liste des monstres de l'objet ; cmonstres : nom, image et taux de drop, sans les caractéristiques)
            if (genre = "aobjets")
                choix := "&%24select%5B%5D=id&%24select%5B%5D=iconId&%24select%5B%5D=img"
            else if (genre = "cdrops")
                choix := "&%24select%5B%5D=id&%24select%5B%5D=dropMonsterIds"
            else if (genre = "monstres" || genre = "qmonstres" || genre = "qpnj")
                choix := "&%24select%5B%5D=id&%24select%5B%5D=name"     ; seul le nom est utilisé : les fiches complètes (grades, sorts…) étaient très lourdes
            else if (genre = "cmonstres")
                choix := "&%24select%5B%5D=id&%24select%5B%5D=name&%24select%5B%5D=drops&%24select%5B%5D=img&%24select%5B%5D=gfxId&%24select%5B%5D=look&%24select%5B%5D=isBoss&%24select%5B%5D=isMiniBoss&lang=fr"
            liste := SubStr(param, StrLen(genre) + 2)
            lot := ""
            n := 0
            taille := (genre = "msucces" || genre = "crecettes") ? 10 : 40   ; les succès de monstres embarquent les fiches de monstres : lots plus petits
            for id in StrSplit(liste, ",") {
                id := Trim(id)
                if !RegExMatch(id, "^\d+$")
                    continue
                if (genre = "crecettes") {
                    ; une recette à la fois, retrouvée par l'identifiant de l'objet fabriqué (même requête que celle qui fonctionne dans le navigateur)
                    ImporterPages(genre, "https://api.dofusdb.fr/recipes?resultId=" id)
                    continue
                }
                lot .= "&id%5B%24in%5D%5B%5D=" id
                n += 1
                if (n = taille) {
                    ImporterPages(genre, "https://api.dofusdb.fr/" point "?" SubStr(lot, 2) choix)
                    lot := ""
                    n := 0
                }
            }
            if (n > 0)
                ImporterPages(genre, "https://api.dofusdb.fr/" point "?" SubStr(lot, 2) choix)
        }
        Journaliser("Import « " genre " » terminé en " (A_TickCount - debutImport) " ms")
        Envoyer('{"type":"import-fin","genre":"' genre '"}')
    } catch as e {
        Journaliser("Import « " genre " » en échec : " e.Message)
        Envoyer('{"type":"import-erreur","message":"' JsonEchapper(e.Message) '"}')
    }
    importEnCours := false
}

ImporterPages(genre, urlBase, maxTotal := 0, taillePage := 50) {
    sep := InStr(urlBase, "?") ? "&" : "?"
    skip := 0
    Loop {
        texte := HttpGet(urlBase sep "%24limit=" taillePage "&%24skip=" skip)
        if !RegExMatch(texte, '"total":(\d+)', &total) || !RegExMatch(texte, '"limit":(\d+)', &limite)
            throw Error("Réponse inattendue : " SubStr(texte, 1, 120))
        if (maxTotal && Integer(total[1]) > maxTotal)
            throw Error("Filtre ignoré par l'API (" total[1] " résultats)")
        Envoyer('{"type":"import","genre":"' genre '","page":' texte '}')
        skip += Max(1, Integer(limite[1]))
        if (skip >= Integer(total[1]))
            break
        Sleep(20)
    }
}

HttpGet(url) {
    whr := ComObject("WinHttp.WinHttpRequest.5.1")
    whr.SetTimeouts(5000, 5000, 10000, 20000)
    whr.Open("GET", url, false)
    whr.SetRequestHeader("Accept", "application/json")
    whr.Send()
    if (whr.Status != 200)
        throw Error("HTTP " whr.Status " sur " SubStr(url, 1, 90))
    texte := Trim(LireUtf8(whr))
    if (SubStr(texte, 1, 1) != "{")
        throw Error("Réponse non JSON")
    return texte
}

; Chasse au trésor : cartes dans une direction avec leurs indices (DofusDB), recherche saisie à la main et lancée sur clic
ChercherChasse(param, cible) {
    if !RegExMatch(param, "^(-?\d+),(-?\d+),([0-7])$", &m) {
        Envoyer('{"type":"chasse-erreur","message":"Paramètres invalides"}', cible)
        return
    }
    try {
        texte := HttpGet("https://api.dofusdb.fr/treasure-hunt?x=" m[1] "&y=" m[2] "&direction=" m[3] "&%24limit=50&lang=fr")
        Envoyer('{"type":"chasse","x":' m[1] ',"y":' m[2] ',"dir":' m[3] ',"page":' texte '}', cible)
    } catch as e {
        Envoyer('{"type":"chasse-erreur","message":"' JsonEchapper(e.Message) '"}', cible)
    }
}

; Fenêtre détachée de la chasse au trésor : petite fenêtre qui peut rester au premier plan (aucune interaction avec le jeu)
OuvrirChasse(theme) {
    global fenChasse, wvcChasse, wvChasse, gestChasse
    theme := RegExReplace(theme, "[^a-z0-9_-]", "")
    if (theme = "")
        theme := "ardoise"
    try {
        if IsObject(fenChasse) {
            fenChasse.Show()
            try WinActivate("ahk_id " fenChasse.Hwnd)
            Envoyer('{"type":"theme","id":"' theme '"}', wvChasse)
            return
        }
        largeur := 460
        hauteur := Min(780, A_ScreenHeight - 120)
        posX := A_ScreenWidth - largeur - 40
        fenChasse := Gui("+Resize +MinSize380x520 +AlwaysOnTop", "Compagnon - Chasse au tresor")
        fenChasse.BackColor := "2B1A0E"
        fenChasse.OnEvent("Close", FermerChasse)
        fenChasse.OnEvent("Size", RedimensionnerChasse)
        fenChasse.Show("w" largeur " h" hauteur " x" posX " y60")
        wvcChasse := WebView2.create(fenChasse.Hwnd)
        wvChasse := wvcChasse.CoreWebView2
        gestChasse := WebView2.Handler(MessageRecuChasse)
        wvChasse.add_WebMessageReceived(gestChasse)
        try wvChasse.Settings.IsWebMessageEnabled := true
        wvChasse.Navigate(CheminVersUrl(A_ScriptDir "\ui\chasse.html") "?theme=" theme)
        wvcChasse.Fill()
    } catch as e {
        MsgBox("Impossible d'ouvrir la fenetre de chasse :`n" e.Message "`n`nDans : " e.What " (ligne " e.Line ")")
        try fenChasse.Destroy()
        fenChasse := ""
    }
}

FermerChasse(*) {
    fenChasse.Hide()
    return 1        ; on masque au lieu de détruire : la fenêtre se rouvre instantanément
}

RedimensionnerChasse(fenetre, etat, largeur, hauteur) {
    if (etat = -1 || !IsObject(wvcChasse))
        return
    wvcChasse.Fill()
}

MessageRecuChasse(params*) {
    try {
        msg := LireMessage(params)
        if (SubStr(msg, 1, 7) = "chasse:")
            ChercherChasse(SubStr(msg, 8), wvChasse)
        else if (SubStr(msg, 1, 10) = "chasse-top")
            fenChasse.Opt((SubStr(msg, 12) = "1" ? "+" : "-") "AlwaysOnTop")
    } catch as e {
        MsgBox("Erreur de liaison avec la fenêtre de chasse :`n" e.Message)
    }
}

; ── Fenêtre détachée « Solution de quête » : même principe que la chasse au trésor, aucune interaction avec le jeu ──
; L'interface principale envoie le succès, ses quêtes et leur état ; la fenêtre renvoie la validation d'une quête.
MemoriserSolution(json) {
    global chargeSolution
    chargeSolution := json
    SetTimer(OuvrirSolution, -20)   ; hors du gestionnaire de messages : la création de WebView2 y reste bloquée
}

SynchroSolution(json) {
    if (IsObject(fenSolution) && solutionPrete && IsObject(wvSolution))
        Envoyer(json, wvSolution)
}

OuvrirSolution() {
    global fenSolution, wvcSolution, wvSolution, gestSolution, solutionPrete
    theme := "ardoise"
    if RegExMatch(chargeSolution, '"theme":"([a-z0-9_-]+)"', &t)
        theme := t[1]
    try {
        if IsObject(fenSolution) {
            fenSolution.Show()
            try WinActivate("ahk_id " fenSolution.Hwnd)
            if solutionPrete
                Envoyer(chargeSolution, wvSolution)
            return
        }
        largeur := 560
        hauteur := Min(840, A_ScreenHeight - 120)
        posX := Max(0, A_ScreenWidth - largeur - 60)
        fenSolution := Gui("+Resize +MinSize420x480 +AlwaysOnTop", "Compagnon - Solution de quête")
        fenSolution.BackColor := "2B1A0E"
        fenSolution.OnEvent("Close", FermerSolution)
        fenSolution.OnEvent("Size", RedimensionnerSolution)
        fenSolution.Show("w" largeur " h" hauteur " x" posX " y50")
        wvcSolution := WebView2.create(fenSolution.Hwnd)
        wvSolution := wvcSolution.CoreWebView2
        gestSolution := WebView2.Handler(MessageRecuSolution)
        wvSolution.add_WebMessageReceived(gestSolution)
        try wvSolution.Settings.IsWebMessageEnabled := true
        wvSolution.Navigate(CheminVersUrl(A_ScriptDir "\ui\solution.html") "?theme=" theme)
        wvcSolution.Fill()
    } catch as e {
        MsgBox("Impossible d'ouvrir la fenetre de solution :`n" e.Message "`n`nDans : " e.What " (ligne " e.Line ")")
        try fenSolution.Destroy()
        fenSolution := ""
    }
}

FermerSolution(*) {
    fenSolution.Hide()
    return 1        ; on masque au lieu de détruire : la fenêtre se rouvre instantanément
}

RedimensionnerSolution(fenetre, etat, largeur, hauteur) {
    if (etat = -1 || !IsObject(wvcSolution))
        return
    wvcSolution.Fill()
}

MessageRecuSolution(params*) {
    global solutionPrete
    try {
        msg := LireMessage(params)
        if (msg = "solution-pret") {
            solutionPrete := true
            if (chargeSolution != "")
                Envoyer(chargeSolution, wvSolution)
        } else if (SubStr(msg, 1, 15) = "solution-titre:") {
            titre := Trim(RegExReplace(SubStr(msg, 16), "[\r\n\t]+", " "))
            fenSolution.Title := "Compagnon - Solution de quête" (titre != "" ? " - " titre : "")
        } else if (SubStr(msg, 1, 17) = "solution-valider:") {
            if RegExMatch(SubStr(msg, 18), "^(\d+):([01])$", &m)
                Envoyer('{"type":"solution-valider","id":' m[1] ',"fait":' (m[2] = "1" ? "true" : "false") '}')
        }
    } catch as e {
        MsgBox("Erreur de liaison avec la fenêtre de solution :`n" e.Message)
    }
}

; ── Fenêtres détachées « Chasse aux Dopeuls » et « Éternelle moisson » (même principe que la solution de quête) ──
; L'interface principale garde l'état et envoie tout ; chaque fenêtre renvoie ses actions (case cochée…) à l'interface principale.
MemoriserDopeuls(json) {
    global chargeDopeuls
    chargeDopeuls := json
    SetTimer(OuvrirDopeuls, -20)   ; hors du gestionnaire de messages : la création de WebView2 y reste bloquée
}

SynchroDopeuls(json) {
    if (IsObject(fenDopeuls) && pretDopeuls && IsObject(wvDopeuls))
        Envoyer(json, wvDopeuls)
}

OuvrirDopeuls() {
    global fenDopeuls, wvcDopeuls, wvDopeuls, gestDopeuls, pretDopeuls
    theme := "ardoise"
    if RegExMatch(chargeDopeuls, '"theme":"([a-z0-9_-]+)"', &t)
        theme := t[1]
    try {
        if IsObject(fenDopeuls) {
            fenDopeuls.Show()
            try WinSetAlwaysOnTop(1, "ahk_id " fenDopeuls.Hwnd)
            try WinActivate("ahk_id " fenDopeuls.Hwnd)
            if pretDopeuls
                Envoyer(chargeDopeuls, wvDopeuls)
            return
        }
        largeur := 470
        hauteur := Min(235, A_ScreenHeight - 120)
        posX := Max(0, A_ScreenWidth - largeur - 40)
        fenDopeuls := Gui("+Resize +MinSize420x200 +AlwaysOnTop", "Compagnon - Chasse aux Dopeuls")
        fenDopeuls.BackColor := "2B1A0E"
        fenDopeuls.OnEvent("Close", FermerDopeuls)
        fenDopeuls.OnEvent("Size", RedimensionnerDopeuls)
        fenDopeuls.Show("w" largeur " h" hauteur " x" posX " y50")
        WinSetAlwaysOnTop(1, "ahk_id " fenDopeuls.Hwnd)   ; toujours au premier plan, sans moyen de le retirer
        wvcDopeuls := WebView2.create(fenDopeuls.Hwnd)
        wvDopeuls := wvcDopeuls.CoreWebView2
        gestDopeuls := WebView2.Handler(MessageRecuDopeuls)
        wvDopeuls.add_WebMessageReceived(gestDopeuls)
        try wvDopeuls.Settings.IsWebMessageEnabled := true
        wvDopeuls.Navigate(CheminVersUrl(A_ScriptDir "\ui\outil.html") "?outil=dopeuls&theme=" theme)
        wvcDopeuls.Fill()
    } catch as e {
        MsgBox("Impossible d'ouvrir la fenetre Chasse aux Dopeuls :`n" e.Message "`n`nDans : " e.What " (ligne " e.Line ")")
        try fenDopeuls.Destroy()
        fenDopeuls := ""
    }
}

FermerDopeuls(*) {
    fenDopeuls.Hide()
    return 1        ; on masque au lieu de détruire : la fenêtre se rouvre instantanément
}

RedimensionnerDopeuls(fenetre, etat, largeur, hauteur) {
    if (etat = -1 || !IsObject(wvcDopeuls))
        return
    wvcDopeuls.Fill()
}

MessageRecuDopeuls(params*) {
    global pretDopeuls
    try {
        msg := LireMessage(params)
        if (msg = "outil-pret") {
            pretDopeuls := true
            if (chargeDopeuls != "")
                Envoyer(chargeDopeuls, wvDopeuls)
        } else if (SubStr(msg, 1, 13) = "outil-action:") {
            ; l'action est un objet JSON écrit par notre propre page : on la transmet telle quelle à l'interface principale
            if (SubStr(msg, 14, 1) = "{")
                Envoyer('{"type":"outil-action","a":' SubStr(msg, 14) '}')
        }
    } catch as e {
        MsgBox("Erreur de liaison avec la fenêtre Chasse aux Dopeuls :`n" e.Message)
    }
}

MemoriserMoisson(json) {
    global chargeMoisson
    chargeMoisson := json
    SetTimer(OuvrirMoisson, -20)   ; hors du gestionnaire de messages : la création de WebView2 y reste bloquée
}

SynchroMoisson(json) {
    if (IsObject(fenMoisson) && pretMoisson && IsObject(wvMoisson))
        Envoyer(json, wvMoisson)
}

OuvrirMoisson() {
    global fenMoisson, wvcMoisson, wvMoisson, gestMoisson, pretMoisson
    theme := "ardoise"
    if RegExMatch(chargeMoisson, '"theme":"([a-z0-9_-]+)"', &t)
        theme := t[1]
    try {
        if IsObject(fenMoisson) {
            fenMoisson.Show()
            try WinActivate("ahk_id " fenMoisson.Hwnd)
            if pretMoisson
                Envoyer(chargeMoisson, wvMoisson)
            return
        }
        largeur := 520
        hauteur := Min(820, A_ScreenHeight - 120)
        posX := Max(0, A_ScreenWidth - largeur - 110)
        fenMoisson := Gui("+Resize +MinSize400x460 +AlwaysOnTop", "Compagnon - Éternelle moisson")
        fenMoisson.BackColor := "2B1A0E"
        fenMoisson.OnEvent("Close", FermerMoisson)
        fenMoisson.OnEvent("Size", RedimensionnerMoisson)
        fenMoisson.Show("w" largeur " h" hauteur " x" posX " y80")
        wvcMoisson := WebView2.create(fenMoisson.Hwnd)
        wvMoisson := wvcMoisson.CoreWebView2
        gestMoisson := WebView2.Handler(MessageRecuMoisson)
        wvMoisson.add_WebMessageReceived(gestMoisson)
        try wvMoisson.Settings.IsWebMessageEnabled := true
        wvMoisson.Navigate(CheminVersUrl(A_ScriptDir "\ui\outil.html") "?outil=moisson&theme=" theme)
        wvcMoisson.Fill()
    } catch as e {
        MsgBox("Impossible d'ouvrir la fenetre Éternelle moisson :`n" e.Message "`n`nDans : " e.What " (ligne " e.Line ")")
        try fenMoisson.Destroy()
        fenMoisson := ""
    }
}

FermerMoisson(*) {
    fenMoisson.Hide()
    return 1        ; on masque au lieu de détruire : la fenêtre se rouvre instantanément
}

RedimensionnerMoisson(fenetre, etat, largeur, hauteur) {
    if (etat = -1 || !IsObject(wvcMoisson))
        return
    wvcMoisson.Fill()
}

MessageRecuMoisson(params*) {
    global pretMoisson
    try {
        msg := LireMessage(params)
        if (msg = "outil-pret") {
            pretMoisson := true
            if (chargeMoisson != "")
                Envoyer(chargeMoisson, wvMoisson)
        } else if (SubStr(msg, 1, 13) = "outil-action:") {
            ; l'action est un objet JSON écrit par notre propre page : on la transmet telle quelle à l'interface principale
            if (SubStr(msg, 14, 1) = "{")
                Envoyer('{"type":"outil-action","a":' SubStr(msg, 14) '}')
        }
    } catch as e {
        MsgBox("Erreur de liaison avec la fenêtre Éternelle moisson :`n" e.Message)
    }
}

JsonEchapper(texte) {
    texte := StrReplace(texte, "\", "\\")
    texte := StrReplace(texte, '"', '\"')
    return RegExReplace(texte, "[\r\n\t]+", " ")
}

EcrireAtomique(chemin, contenu) {
    try {
        tmp := chemin ".tmp"
        f := FileOpen(tmp, "w", "UTF-8-RAW")
        f.Write(contenu)
        f.Close()
        if FileExist(chemin)
            FileCopy(chemin, chemin ".bak", 1)
        FileMove(tmp, chemin, 1)
        Envoyer('{"type":"sauve"}')
    } catch as e {
        Journaliser("Écriture de " chemin " impossible : " e.Message)
        MsgBox("L'écriture du fichier a échoué :`n" e.Message)
    }
}


; ── Journal d'erreurs et sauvegardes ─────────────────────────
; Tout reste dans le dossier data de Compagnon : journal-erreurs.log et sauvegardes\ (copies de journal.json).

Journaliser(texte) {
    try {
        if FileExist(FichierJournalErreurs) && (FileGetSize(FichierJournalErreurs) > 300000)
            FileMove(FichierJournalErreurs, FichierJournalErreurs ".ancien", 1)   ; le journal ne grossit jamais sans limite
        FileAppend(FormatTime(, "yyyy-MM-dd HH:mm:ss") "  " texte "`n", FichierJournalErreurs, "UTF-8-RAW")
    }
}

; Appelée par AutoHotkey à chaque erreur du script : on la note, puis le comportement habituel continue (return 0)
JournaliserErreurAHK(e, mode) {
    try Journaliser("AutoHotkey (" mode ") : " e.Message " | dans " e.What " | ligne " e.Line (e.Extra != "" ? " | " e.Extra : ""))
    return 0
}

InfoSauvegarde(ok, texte) {
    Envoyer('{"type":"info-sauvegarde","ok":' (ok ? "true" : "false") ',"message":"' JsonEchapper(texte) '"}')
}

; Une copie de la progression au premier lancement de chaque jour (14 jours gardés)
SauvegardeDuJour() {
    try {
        if !FileExist(FichierEtat) || (FileGetSize(FichierEtat) < 50)
            return
        if !DirExist(DossierSauvegardes)
            DirCreate(DossierSauvegardes)
        cible := DossierSauvegardes "\journal-" FormatTime(, "yyyy-MM-dd") ".json"
        if !FileExist(cible)
            FileCopy(FichierEtat, cible)
        ElaguerSauvegardes("journal-????-??-??.json", 14)
    } catch as e {
        Journaliser("Copie automatique impossible : " e.Message)
    }
}

; Supprime les plus anciennes copies d'un même type au-delà de « garder » (les noms contiennent la date : l'ordre alphabétique est l'ordre du temps)
ElaguerSauvegardes(motif, garder) {
    liste := ""
    Loop Files, DossierSauvegardes "\" motif
        liste .= A_LoopFileName "`n"
    liste := Trim(liste, "`n")
    if (liste = "")
        return
    noms := StrSplit(Sort(liste), "`n")
    i := 1
    while (noms.Length - i + 1 > garder) {
        try FileDelete(DossierSauvegardes "\" noms[i])
        i += 1
    }
}

; Mise de côté de la progression actuelle, juste avant qu'une restauration la remplace
CopieDeSecurite() {
    try {
        if !FileExist(FichierEtat)
            return
        if !DirExist(DossierSauvegardes)
            DirCreate(DossierSauvegardes)
        FileCopy(FichierEtat, DossierSauvegardes "\avant-restauration-" FormatTime(, "yyyyMMdd-HHmmss") ".json", 1)
        ElaguerSauvegardes("avant-restauration-*.json", 5)
    } catch as e {
        Journaliser("Copie de sécurité impossible : " e.Message)
    }
}

ListerSauvegardes() {
    elements := ""
    try {
        Loop Files, DossierSauvegardes "\*.json" {
            elements .= (elements = "" ? "" : ",") '{"nom":"' JsonEchapper(A_LoopFileName) '","octets":' A_LoopFileSize ',"date":"' FormatTime(A_LoopFileTimeModified, "yyyy-MM-dd HH:mm") '"}'
        }
    }
    taille := FileExist(FichierJournalErreurs) ? FileGetSize(FichierJournalErreurs) : 0
    Envoyer('{"type":"sauvegardes","liste":[' elements '],"journal":' taille '}')
}

ExporterDonnees() {
    try {
        if !FileExist(FichierEtat) {
            InfoSauvegarde(false, "Aucune progression enregistrée à exporter pour l'instant.")
            return
        }
        dest := FileSelect("S16", A_Desktop "\Compagnon-sauvegarde-" FormatTime(, "yyyy-MM-dd") ".json", "Exporter mes données Compagnon", "Sauvegarde Compagnon (*.json)")
        if (dest = "")
            return
        if !RegExMatch(dest, "i)\.json$")
            dest .= ".json"
        FileCopy(FichierEtat, dest, 1)
        InfoSauvegarde(true, "Données exportées : " dest)
    } catch as e {
        Journaliser("Export impossible : " e.Message)
        InfoSauvegarde(false, "Export impossible : " e.Message)
    }
}

ImporterDonnees() {
    try {
        fichier := FileSelect(3, A_Desktop, "Choisis une sauvegarde Compagnon", "Sauvegarde Compagnon (*.json)")
        if (fichier = "") {
            Envoyer('{"type":"restauration","annule":true}')
            return
        }
        SplitPath(fichier, &nom)
        EnvoyerSauvegardeVersUI(fichier, nom)
    } catch as e {
        Journaliser("Import d'une sauvegarde impossible : " e.Message)
        InfoSauvegarde(false, "Import impossible : " e.Message)
    }
}

RestaurerSauvegarde(nom) {
    try {
        if !RegExMatch(nom, "^[A-Za-z0-9_\-]+\.json$")     ; uniquement un fichier du dossier sauvegardes, jamais un chemin
            throw Error("Nom de sauvegarde invalide.")
        chemin := DossierSauvegardes "\" nom
        if !FileExist(chemin)
            throw Error("Sauvegarde introuvable : " nom)
        EnvoyerSauvegardeVersUI(chemin, nom)
    } catch as e {
        Journaliser("Restauration impossible : " e.Message)
        InfoSauvegarde(false, "Restauration impossible : " e.Message)
    }
}

; Lit un fichier de sauvegarde et le confie à l'interface, qui le vérifie et demande confirmation avant de remplacer quoi que ce soit
EnvoyerSauvegardeVersUI(chemin, nom) {
    if (FileGetSize(chemin) > 40000000)
        throw Error("Fichier trop volumineux pour une sauvegarde Compagnon.")
    contenu := LTrim(Trim(FileRead(chemin, "UTF-8")), Chr(0xFEFF))
    if (SubStr(contenu, 1, 1) != "{")
        throw Error("Ce fichier n'est pas une sauvegarde Compagnon.")
    Envoyer('{"type":"restauration","nom":"' JsonEchapper(nom) '","contenu":"' JsonEchapper(contenu) '"}')
}

OuvrirJournalErreurs() {
    try {
        if !FileExist(FichierJournalErreurs) {
            InfoSauvegarde(true, "Le journal d'erreurs est vide : aucun problème noté pour l'instant.")
            return
        }
        Run('notepad.exe "' FichierJournalErreurs '"')
    } catch as e {
        InfoSauvegarde(false, "Impossible d'ouvrir le journal : " e.Message)
    }
}

CopierJournalErreurs() {
    try {
        if !FileExist(FichierJournalErreurs) {
            InfoSauvegarde(true, "Le journal d'erreurs est vide : rien à copier.")
            return
        }
        contenu := FileRead(FichierJournalErreurs, "UTF-8")
        if (StrLen(contenu) > 6000)
            contenu := "[…]`n" SubStr(contenu, -6000)
        A_Clipboard := "Compagnon : AutoHotkey " A_AhkVersion ", Windows " A_OSVersion "`n" contenu
        InfoSauvegarde(true, "Journal copié : tu peux le coller dans la conversation.")
    } catch as e {
        InfoSauvegarde(false, "Impossible de copier le journal : " e.Message)
    }
}

; Atelier : une liste de courses se range dans un fichier .json choisi par l'utilisateur (export) ou se relit depuis un tel fichier (import) ; l'interface vérifie le contenu
ExporterListeAtelier(contenu) {
    try {
        dest := FileSelect("S16", A_Desktop "\Atelier-liste-" FormatTime(, "yyyy-MM-dd") ".json", "Exporter ma liste de courses", "Liste Atelier Compagnon (*.json)")
        if (dest = "")
            return
        if !RegExMatch(dest, "i)\.json$")
            dest .= ".json"
        f := FileOpen(dest, "w", "UTF-8-RAW")
        f.Write(contenu)
        f.Close()
        Envoyer('{"type":"atelier-info","ok":true,"message":"' JsonEchapper("Liste exportée : " dest) '"}')
    } catch as e {
        Journaliser("Export de la liste impossible : " e.Message)
        Envoyer('{"type":"atelier-info","ok":false,"message":"' JsonEchapper("Export impossible : " e.Message) '"}')
    }
}

ImporterListeAtelier() {
    try {
        fichier := FileSelect(3, A_Desktop, "Choisis une liste de courses de l'Atelier", "Liste Atelier Compagnon (*.json)")
        if (fichier = "")
            return
        if (FileGetSize(fichier) > 20000000)
            throw Error("Fichier trop volumineux.")
        contenu := LTrim(Trim(FileRead(fichier, "UTF-8")), Chr(0xFEFF))
        if (SubStr(contenu, 1, 1) != "{")
            throw Error("Ce fichier n'est pas une liste de l'Atelier.")
        SplitPath(fichier, &nom)
        Envoyer('{"type":"liste-import","nom":"' JsonEchapper(nom) '","contenu":"' JsonEchapper(contenu) '"}')
    } catch as e {
        Journaliser("Import de la liste impossible : " e.Message)
        Envoyer('{"type":"atelier-info","ok":false,"message":"' JsonEchapper("Import impossible : " e.Message) '"}')
    }
}

OuvrirDossierData() {
    try Run('explorer.exe "' DossierData '"')
}


; ── Lecture d'une capture d'écran (reconnaissance de texte intégrée à Windows) ──
; Tu choisis toi-même l'image, ou tu cliques sur la pastille de capture (jamais de capture automatique du jeu).

LireCapture(fichier := "", auto := false) {
    if (fichier = "")
        fichier := FileSelect(3, , "Choisis la capture d'écran du résultat de combat", "Images (*.png; *.jpg; *.jpeg; *.bmp)")
    if (fichier = "") {
        Envoyer('{"type":"capture-annule"}')
        return
    }
    try {
        if !IsSet(OCR)
            throw Error("Bibliothèque OCR absente : copie OCR.ahk dans le dossier Lib")
        resultat := OCR.FromFile(fichier, {scale: 2})
        liste := ""
        for mot in resultat.Words {
            liste .= (liste = "" ? "" : ",") '{"t":"' JsonEchapper(mot.Text) '","x":' Round(mot.x) ',"y":' Round(mot.y) ',"w":' Round(mot.w) ',"h":' Round(mot.h) '}'
        }
        ; l'image choisie est aussi renvoyée à l'interface (pour repérer le cadre doré du niveau oméga) ; sans effet si elle est trop lourde
        img := "", mime := ""
        try {
            SplitPath(fichier, , , &ext)
            mime := (StrLower(ext) = "png") ? "image/png" : (StrLower(ext) = "bmp") ? "image/bmp" : "image/jpeg"
            if (FileGetSize(fichier) < 12000000)
                img := Base64Fichier(fichier)
        }
        Envoyer('{"type":"capture","auto":' (auto ? "true" : "false") ',"mots":[' liste '],"mime":"' mime '","img":"' img '"}')
    } catch as e {
        Envoyer('{"type":"capture-erreur","auto":' (auto ? "true" : "false") ',"message":"' JsonEchapper(e.Message) '"}')
    }
}


; Contenu d'un fichier en base64 (sans retours à la ligne), via crypt32
Base64Fichier(chemin) {
    f := FileOpen(chemin, "r")
    n := f.Length
    buf := Buffer(n)
    f.RawRead(buf, n)
    f.Close()
    len := 0
    if !DllCall("crypt32\CryptBinaryToStringW", "Ptr", buf, "UInt", n, "UInt", 0x40000001, "Ptr", 0, "UInt*", &len)
        return ""
    out := Buffer(len * 2)
    if !DllCall("crypt32\CryptBinaryToStringW", "Ptr", buf, "UInt", n, "UInt", 0x40000001, "Ptr", out, "UInt*", &len)
        return ""
    return StrGet(out, len, "UTF-16")
}


; ── Téléchargement des icônes de challenges dans assets\images\challenges (une seule fois, sur clic) ──
TelechargerIcones(param) {
    morceaux := StrSplit(param, "|")
    base := morceaux[1]
    ids := StrSplit(morceaux[2], ",")
    dossier := A_ScriptDir "\assets\images\challenges"
    DirCreate(dossier)
    total := ids.Length, fait := 0, nouveaux := 0, echecs := 0, derniereErreur := "", consecutifs := 0, presentes := 0
    for id in ids {
        id := RegExReplace(id, "[^0-9]")
        if (id = "")
            continue
        cible := dossier "\" id ".png"
        if ImageValide(cible)
            presentes++
        else {
            try {
                Download(base id ".png", cible)
                if !ImageValide(cible)
                    throw Error("image absente du site DofusDB (ou format inattendu)")
                nouveaux++
                consecutifs := 0
            } catch as e {
                echecs++, consecutifs++
                derniereErreur := e.Message
                try FileDelete(cible)
            }
            Sleep(250)
        }
        fait++
        if (Mod(fait, 5) = 0)
            Envoyer('{"type":"icones","fin":false,"fait":' fait ',"total":' total '}')
        if (consecutifs >= 3)
            break
    }
    message := nouveaux " icône(s) téléchargée(s) dans assets\images\challenges (" presentes " déjà présente(s))."
    if (echecs)
        message .= " Échec pour " echecs " : " derniereErreur ". Tu peux aussi enregistrer les images toi-même dans ce dossier (assets\images\challenges), nommées <numéro>.png."
    Envoyer('{"type":"icones","fin":true,"message":"' JsonEchapper(message) '"}')
}

; Images : param = « catégorie/nom=adresse|catégorie/nom=adresse… », enregistrées dans assets\images\<catégorie>\<nom>.png
; Téléchargées une par une par minuterie : AutoHotkey reste disponible pour le reste de l'application pendant ce temps.
EtatImages() {
    static e := Map("file", [], "idx", 0, "forcer", false, "nouveaux", 0, "echecs", 0, "erreur", "", "consecutifs", 0, "actif", false
        , "lot", [], "total", 0, "pid", 0, "cfg", "", "inchangees", 0, "urlsEchec", [], "nonTentees", 0)
    return e
}
TelechargerImagesMonstres(param, forcer) {
    e := EtatImages()
    if (e["actif"])
        return
    DirCreate(A_ScriptDir "\assets\images")
    e["forcer"] := forcer, e["inchangees"] := 0, e["nouveaux"] := 0, e["echecs"] := 0, e["erreur"] := "", e["consecutifs"] := 0, e["actif"] := true, e["urlsEchec"] := [], e["nonTentees"] := 0
    e["file"] := [], e["idx"] := 0, e["lot"] := [], e["total"] := 0
    ; liste des images réellement à télécharger (les images déjà valides sont ignorées sauf si on force)
    for ligne in StrSplit(param, "|") {
        if RegExMatch(ligne, "^([a-z0-9_-]+(?:/[a-z0-9_-]+){0,2}/[A-Za-z0-9_-]+)=(https://(?:renderer|api)\.dofusdb\.fr/(?!img/maps/)\S+)$", &m) {
            cible := A_ScriptDir "\assets\images\" StrReplace(m[1], "/", "\") ".png"
            SplitPath(cible, , &dossierCible)
            DirCreate(dossierCible)
            if (forcer || !ImageValide(cible))
                e["lot"].Push({url: m[2], cible: cible, temp: cible ".tmp", brut: ligne})
        }
    }
    e["total"] := e["lot"].Length
    if (e["total"] = 0) {
        e["actif"] := false
        Envoyer('{"type":"images-monstres","fin":true,"echecs":0,"nouveaux":0,"message":"0 image à télécharger : tout est déjà présent."}')
        return
    }
    ; méthode rapide : curl.exe (fourni avec Windows 10/11) télécharge plusieurs images en parallèle sur la même connexion
    curl := A_WinDir "\System32\curl.exe"
    if FileExist(curl) {
        try {
            cfg := DossierData "\images.curl"
            f := FileOpen(cfg, "w", "UTF-8-RAW")
            f.Write('parallel`nparallel-max = 8`n')
            n := 0
            for it in e["lot"] {
                n++
                f.Write('url = "' it.url '"`noutput = "' StrReplace(it.temp, "\", "/") '"`nsilent`nfail`nconnect-timeout = 15`nmax-time = 60`nretry = 2`nuser-agent = "Compagnon"`nremote-time`n')
                ; mise à jour : si l'image existe déjà, on ne la retélécharge que si le site la signale plus récente (If-Modified-Since)
                if (forcer && FileExist(it.cible))
                    f.Write('time-cond = "' StrReplace(it.cible, "\", "/") '"`n')
                if (n < e["lot"].Length)
                    f.Write('next`n')
            }
            f.Close()
            e["cfg"] := cfg
            Run('"' curl '" -K "' cfg '"', A_ScriptDir, "Hide", &pid)
            e["pid"] := pid
            SetTimer(SurveillerCurl, -500)
            return
        }
    }
    ; secours : téléchargement une image à la fois
    for it in e["lot"]
        e["file"].Push(it.brut)
    SetTimer(ImageMonstreSuivante, -10)
}

; Suivi du téléchargement parallèle : progression, puis contrôle des fichiers reçus
SurveillerCurl() {
    e := EtatImages()
    fait := 0
    for it in e["lot"] {
        if FileExist(it.temp)
            fait += 1
    }
    if ProcessExist(e["pid"]) {
        Envoyer('{"type":"images-monstres","fin":false,"fait":' Min(fait, e["total"]) ',"total":' e["total"] '}')
        SetTimer(SurveillerCurl, -500)
        return
    }
    reste := []
    for it in e["lot"] {
        ok := false
        if ImageValide(it.temp) {
            try {
                FileMove(it.temp, it.cible, true)   ; remplace l'ancienne image seulement si la nouvelle est valide
                ok := true
            }
        }
        if ok
            e["nouveaux"] += 1
        else {
            try FileDelete(it.temp)
            if (e["forcer"] && FileExist(it.cible))
                e["inchangees"] += 1   ; le site n'a rien de plus récent (ou injoignable) : on garde l'image locale
            else
                reste.Push(it.brut)
        }
    }
    try FileDelete(e["cfg"])
    if (e["nouveaux"] = 0 && reste.Length) {   ; curl inutilisable ou refusé : on essaie la méthode lente
        e["file"] := reste, e["idx"] := 0, e["echecs"] := 0, e["consecutifs"] := 0
        SetTimer(ImageMonstreSuivante, -10)
        return
    }
    e["echecs"] := reste.Length
    for brut in reste {
        if RegExMatch(brut, "=(https://\S+)$", &um)
            e["urlsEchec"].Push(um[1])
    }
    for i, brut in reste {
        if (i > 20)
            break
        Journaliser("Image non reçue (curl) : " brut)
    }
    message := e["nouveaux"] " image(s) téléchargée(s) ou mise(s) à jour dans assets\images."
    if (e["inchangees"])
        message .= " " e["inchangees"] " déjà à jour."
    if (reste.Length)
        message .= " Échec pour " reste.Length " image(s)."
    e["actif"] := false
    Envoyer('{"type":"images-monstres","fin":true,"echecs":' e["echecs"] ',"nouveaux":' e["nouveaux"] ',"absentes":' ListeJson(e["urlsEchec"]) ',"message":"' JsonEchapper(message) '"}')
}
ImageMonstreSuivante() {
    e := EtatImages()
    e["idx"] += 1
    total := e["file"].Length
    if (e["idx"] <= total && e["consecutifs"] < 20) {
        if RegExMatch(e["file"][e["idx"]], "^([a-z0-9_-]+(?:/[a-z0-9_-]+){0,2}/[A-Za-z0-9_-]+)=(https://(?:renderer|api)\.dofusdb\.fr/(?!img/maps/)\S+)$", &m) {
            cible := A_ScriptDir "\assets\images\" StrReplace(m[1], "/", "\") ".png"
            SplitPath(cible, , &dossierCible)
            DirCreate(dossierCible)
            if (e["forcer"] || !ImageValide(cible)) {
                temp := cible ".tmp"
                try {
                    Download(m[2], temp)
                    if !ImageValide(temp)
                        throw Error("image absente du site DofusDB (ou format inattendu)")
                    FileMove(temp, cible, true)   ; remplace l'ancienne image seulement si la nouvelle est valide
                    e["nouveaux"] += 1
                    e["consecutifs"] := 0
                } catch as err {
                    e["echecs"] += 1, e["consecutifs"] += 1
                    e["erreur"] := err.Message
                    e["urlsEchec"].Push(m[2])
                    if (e["echecs"] <= 20)
                        Journaliser("Image non reçue : " m[2] " (" err.Message ")")
                    try FileDelete(temp)
                }
            }
        }
        if (Mod(e["idx"], 3) = 0)
            Envoyer('{"type":"images-monstres","fin":false,"fait":' e["idx"] ',"total":' total '}')
        SetTimer(ImageMonstreSuivante, -20)
        return
    }
    e["actif"] := false
    if (e["idx"] <= total)
        e["nonTentees"] := total - e["idx"] + 1
    message := e["nouveaux"] " image(s) téléchargée(s) dans assets\images."
    if (e["echecs"])
        message .= " Échec pour " e["echecs"] " : " e["erreur"] "."
    if (e["nonTentees"])
        message .= " " e["nonTentees"] " image(s) non essayée(s) : trop d'échecs d'affilée (connexion ?), relance le téléchargement."
    Envoyer('{"type":"images-monstres","fin":true,"echecs":' e["echecs"] ',"nouveaux":' e["nouveaux"] ',"absentes":' ListeJson(e["urlsEchec"]) ',"message":"' JsonEchapper(message) '"}')
}

; Rangement des images : assets\monstres\<empreinte>.png → assets\images\<catégorie>\<nom>.png
; param = « empreinte>catégorie/nom|… » (calculé par l'interface, qui connaît les adresses) ; rien n'est supprimé sauf un doublon déjà rangé
RangerAnciennesImages(param) {
    deplacees := 0, doublons := 0
    for ligne in StrSplit(param, "|") {
        if !RegExMatch(ligne, "^([0-9a-f]{8})>([a-z0-9_-]+(?:/[a-z0-9_-]+){0,2}/[A-Za-z0-9_-]+)$", &m)
            continue
        ancien := A_ScriptDir "\assets\monstres\" m[1] ".png"
        if !FileExist(ancien)
            continue
        cible := A_ScriptDir "\assets\images\" StrReplace(m[2], "/", "\") ".png"
        try {
            if ImageValide(cible) {
                FileDelete(ancien)            ; déjà rangée ailleurs : le doublon est retiré
                doublons += 1
            } else if ImageValide(ancien) {
                SplitPath(cible, , &dossierCible)
                DirCreate(dossierCible)
                FileMove(ancien, cible, true)
                deplacees += 1
            }
        }
    }
    if (deplacees || doublons)
        Journaliser("Images rangées par catégorie : " deplacees " déplacée(s), " doublons " doublon(s) retiré(s)")
    try DirDelete(A_ScriptDir "\assets\monstres")      ; ne réussit que si le dossier est vide
}
; Etat d'une catégorie d'images : combien manquent sur l'ordinateur (param = « clé:chemin=adresse|… »)
CompterImagesManquantes(param) {
    p := InStr(param, ":")
    if (p < 2)
        return
    cle := SubStr(param, 1, p - 1)
    total := 0, manquantes := 0, liste := []
    for ligne in StrSplit(SubStr(param, p + 1), "|") {
        if RegExMatch(ligne, "^([a-z0-9_-]+(?:/[a-z0-9_-]+){0,2}/[A-Za-z0-9_-]+)=(https://\S+)$", &m) {
            total += 1
            if !ImageValide(A_ScriptDir "\assets\images\" StrReplace(m[1], "/", "\") ".png") {
                manquantes += 1
                liste.Push(m[2])
            }
        }
    }
    Envoyer('{"type":"images-etat","cle":"' cle '","total":' total ',"manquantes":' manquantes ',"liste":' ListeJson(liste) '}')
}
; Tableau JSON d'adresses (300 au plus)
ListeJson(tab) {
    s := ""
    for u in tab {
        if (A_Index > 300)
            break
        s .= (s = "" ? "" : ",") '"' JsonEchapper(u) '"'
    }
    return "[" s "]"
}
; Objets rangés par type : assets\images\objets\<id>.png → assets\images\objets\<type>\<id>.png (paires « ancien>nouveau », chemins relatifs à assets\images)
RangerImagesParType(param) {
    deplacees := 0, doublons := 0
    for ligne in StrSplit(param, "|") {
        if !RegExMatch(ligne, "^([a-z0-9_-]+(?:/[a-z0-9_-]+){0,2}/[A-Za-z0-9_-]+)>([a-z0-9_-]+(?:/[a-z0-9_-]+){0,2}/[A-Za-z0-9_-]+)$", &m)
            continue
        ancien := A_ScriptDir "\assets\images\" StrReplace(m[1], "/", "\") ".png"
        cible := A_ScriptDir "\assets\images\" StrReplace(m[2], "/", "\") ".png"
        if (ancien = cible || !FileExist(ancien))
            continue
        try {
            if ImageValide(cible) {
                FileDelete(ancien)
                doublons += 1
            } else if ImageValide(ancien) {
                SplitPath(cible, , &dossierCible)
                DirCreate(dossierCible)
                FileMove(ancien, cible, true)
                deplacees += 1
            }
        }
    }
    if (deplacees || doublons)
        Journaliser("Images d'objets rangées par type : " deplacees " déplacée(s), " doublons " doublon(s) retiré(s)")
}
; Icônes de challenges : assets\challenges → assets\images\challenges (à chaque démarrage, sans effet une fois fait)
RangerDossierChallenges() {
    ancien := A_ScriptDir "\assets\challenges"
    if !InStr(FileExist(ancien), "D")
        return
    try {
        DirCreate(A_ScriptDir "\assets\images\challenges")
        n := 0
        Loop Files, ancien "\*.png" {
            if FileExist(A_ScriptDir "\assets\images\challenges\" A_LoopFileName)
                continue
            FileMove(A_LoopFileFullPath, A_ScriptDir "\assets\images\challenges\" A_LoopFileName)
            n += 1
        }
        if (n)
            Journaliser("Icônes de challenges rangées dans assets\images\challenges : " n)
        DirDelete(ancien)                  ; ne réussit que si le dossier est vide
    } catch as e {
        Journaliser("Rangement des icônes de challenges : " e.Message)
    }
}

; Vrai si le fichier existe et commence par la signature d'un PNG
ImageValide(chemin) {
    if !FileExist(chemin)
        return false
    try {
        f := FileOpen(chemin, "r")
        signature := f.ReadUInt()
        f.Close()
        return signature = 0x474E5089
    }
    return false
}


; ── Pastille de capture ──────────────────────────────────────
; Petite fenêtre déplaçable, toujours au premier plan, séparée du jeu (rien n'est inséré dans le jeu).
; Un clic de ta part capture la fenêtre qui était active juste avant (le jeu) et l'envoie à Compagnon pour lire les niveaux.
; Aucune capture ni détection automatique : tant que tu ne cliques pas, la pastille ne fait rien.

ReglerPastille(valeur) {
    if (valeur = "1")
        OuvrirPastille()
    else
        FermerPastille(false)
    try IniWrite(valeur = "1" ? "1" : "0", FichierReglages, "pastille", "actif")
}

OuvrirPastille() {
    global fenPastille, wvcPastille, wvPastille, gestPastille
    try {
        if IsObject(fenPastille) {
            fenPastille.Show("NoActivate")
            return
        }
        x := Integer(IniRead(FichierReglages, "pastille", "x", A_ScreenWidth - 300))
        y := Integer(IniRead(FichierReglages, "pastille", "y", 80))
        if (x < 0 || y < 0 || x > A_ScreenWidth - 60 || y > A_ScreenHeight - 40) {
            x := A_ScreenWidth - 300, y := 80
        }
        fenPastille := Gui("+AlwaysOnTop -Caption +ToolWindow", "Compagnon - Pastille")
        fenPastille.BackColor := "2B1A0E"
        fenPastille.Show("NoActivate w250 h46 x" x " y" y)
        wvcPastille := WebView2.create(fenPastille.Hwnd)
        wvPastille := wvcPastille.CoreWebView2
        gestPastille := WebView2.Handler(MessagePastille)
        wvPastille.add_WebMessageReceived(gestPastille)
        try wvPastille.Settings.IsWebMessageEnabled := true
        wvPastille.Navigate(CheminVersUrl(A_ScriptDir "\ui\pastille.html"))
        SetTimer(SuivreFenetreActive, 300)
    } catch as e {
        MsgBox("Impossible d'ouvrir la pastille de capture :`n" e.Message)
    }
}

FermerPastille(prevenir := true) {
    global fenPastille, wvcPastille, wvPastille, gestPastille
    MemoriserPositionPastille()
    SetTimer(SuivreFenetreActive, 0)
    try fenPastille.Destroy()
    fenPastille := "", wvcPastille := "", wvPastille := "", gestPastille := ""
    if prevenir {
        try IniWrite("0", FichierReglages, "pastille", "actif")
        try Envoyer('{"type":"pastille","actif":false}')
    }
}

MemoriserPositionPastille() {
    if !IsObject(fenPastille)
        return
    try {
        fenPastille.GetPos(&x, &y)
        IniWrite(x, FichierReglages, "pastille", "x")
        IniWrite(y, FichierReglages, "pastille", "y")
    }
}

; Fenêtre du jeu : le client Dofus (processus « Dofus… ») ou une fenêtre dont le titre se termine par « 3.8.4.8 - Release »
EstFenetreDofus(h) {
    try {
        if RegExMatch(WinGetProcessName("ahk_id " h), "i)^dofus")
            return true
        return RegExMatch(WinGetTitle("ahk_id " h), "i)\d+(\.\d+){2,}\s*-\s*\w+$") > 0
    }
    return false
}

; retient la dernière fenêtre active (hors Compagnon et bureau) et, à part, la dernière fenêtre de Dofus
SuivreFenetreActive() {
    global dernierJeu, dernierActif
    try {
        h := WinExist("A")
        if (!h || (IsObject(fenPastille) && h = fenPastille.Hwnd) || h = main.Hwnd)
            return
        classe := WinGetClass("ahk_id " h)
        if (classe = "Progman" || classe = "WorkerW" || classe = "Shell_TrayWnd" || classe = "Shell_SecondaryTrayWnd")
            return
        dernierActif := h
        if EstFenetreDofus(h)
            dernierJeu := h
    }
}

MessagePastille(params*) {
    try {
        arg := params[params.Length]
        if IsInteger(arg) {
            ComCall(5, arg, "ptr*", &adresse := 0)
            msg := StrGet(adresse, "UTF-16")
            DllCall("ole32\CoTaskMemFree", "ptr", adresse)
        } else {
            msg := arg.TryGetWebMessageAsString()
        }
        if (msg = "pastille-deplacer") {
            DllCall("ReleaseCapture")
            PostMessage(0xA1, 2, 0, , "ahk_id " fenPastille.Hwnd)   ; WM_NCLBUTTONDOWN sur la barre de titre : Windows déplace la fenêtre
            SetTimer(MemoriserPositionPastille, -1500)
        } else if (msg = "pastille-capturer")
            SetTimer(CapturerPourMiseAJour, -20)
        else if (msg = "pastille-fermer")
            SetTimer(FermerPastille.Bind(true), -20)
    }
}

CapturerPourMiseAJour() {
    global dernierJeu, dernierActif
    chemin := A_Temp "\compagnon-capture.png"
    try FileDelete(chemin)
    try {
        if (!dernierJeu || !WinExist("ahk_id " dernierJeu))
            throw Error("Aucune fenêtre de Dofus trouvée : clique d'abord sur la fenêtre du jeu, puis sur la pastille.")
        if (dernierActif != dernierJeu)
            throw Error("La dernière fenêtre active n'est pas Dofus : clique sur le jeu, puis sur la pastille. Rien n'a été capturé.")
        if (WinGetMinMax("ahk_id " dernierJeu) = -1)
            throw Error("La fenêtre du jeu est réduite : rouvre-la avant de capturer.")
        try fenPastille.Hide()          ; la pastille ne doit pas figurer sur l'image
        Sleep(150)
        erreur := ""
        try CapturerFenetre(dernierJeu, chemin)
        catch as e
            erreur := e.Message
        try fenPastille.Show("NoActivate")
        if (erreur != "")
            throw Error(erreur)
    } catch as e {
        Envoyer('{"type":"capture-erreur","auto":true,"message":"' JsonEchapper(e.Message) '"}')   ; la fenêtre de Compagnon reste où elle est : l'interface répond par une notification
        return
    }
    LireCapture(chemin, true)
}

; Copie de l'écran à l'emplacement de la fenêtre, enregistrée en PNG (GDI et GDI+ de Windows)
CapturerFenetre(hwnd, chemin) {
    WinGetPos(&x, &y, &w, &h, "ahk_id " hwnd)
    if (w < 50 || h < 50)
        throw Error("Fenêtre trop petite pour être capturée.")
    dcEcran := DllCall("GetDC", "ptr", 0, "ptr")
    dcMem := DllCall("CreateCompatibleDC", "ptr", dcEcran, "ptr")
    bmp := DllCall("CreateCompatibleBitmap", "ptr", dcEcran, "int", w, "int", h, "ptr")
    ancien := DllCall("SelectObject", "ptr", dcMem, "ptr", bmp, "ptr")
    ok := DllCall("BitBlt", "ptr", dcMem, "int", 0, "int", 0, "int", w, "int", h, "ptr", dcEcran, "int", x, "int", y, "uint", 0x40CC0020)   ; SRCCOPY | CAPTUREBLT
    DllCall("SelectObject", "ptr", dcMem, "ptr", ancien)
    erreur := ""
    if !ok
        erreur := "La copie de l'écran a échoué."
    else {
        DllCall("LoadLibrary", "str", "gdiplus")
        entree := Buffer(A_PtrSize = 8 ? 24 : 16, 0)
        NumPut("UInt", 1, entree)
        jeton := 0
        DllCall("gdiplus\GdiplusStartup", "ptr*", &jeton, "ptr", entree, "ptr", 0)
        pBitmap := 0
        DllCall("gdiplus\GdipCreateBitmapFromHBITMAP", "ptr", bmp, "ptr", 0, "ptr*", &pBitmap)
        clsid := Buffer(16, 0)
        DllCall("ole32\CLSIDFromString", "wstr", "{557CF406-1A04-11D3-9A73-0000F81EF32E}", "ptr", clsid)   ; encodeur PNG
        if (!pBitmap || DllCall("gdiplus\GdipSaveImageToFile", "ptr", pBitmap, "wstr", chemin, "ptr", clsid, "ptr", 0))
            erreur := "L'enregistrement de la capture a échoué."
        if pBitmap
            DllCall("gdiplus\GdipDisposeImage", "ptr", pBitmap)
        DllCall("gdiplus\GdiplusShutdown", "ptr", jeton)
    }
    DllCall("DeleteObject", "ptr", bmp)
    DllCall("DeleteDC", "ptr", dcMem)
    DllCall("ReleaseDC", "ptr", 0, "ptr", dcEcran)
    if (erreur != "")
        throw Error(erreur)
}


; ── Capture du groupe : menu de la zone de notification, puis confirmation avant toute modification ──

; Menu « Ouvrir la capture du groupe » : affiche la pastille (la crée si besoin) et la met au premier plan
OuvrirCaptureGroupe(*) {
    SetTimer(OuvrirCaptureGroupeSuite, -20)   ; hors du gestionnaire de menu : la création de WebView2 y reste bloquée
}
OuvrirCaptureGroupeSuite() {
    global fenPastille
    ReglerPastille("1")
    try {
        WinSetAlwaysOnTop(true, "ahk_id " fenPastille.Hwnd)
        WinMoveTop("ahk_id " fenPastille.Hwnd)
    }
    try Envoyer('{"type":"pastille","actif":true}')
}

; Demande de confirmation : param = « changements§remarques », lignes séparées par « | ».
; Appliquer renvoie la réponse à l'interface, qui modifie alors le groupe ; Annuler ne change rien. Compagnon reste où il est.
ConfirmerGroupe(param) {
    global fenConfirm
    try fenConfirm.Destroy()
    morceaux := StrSplit(param, "§")
    changements := StrReplace(morceaux[1], "|", "`n")
    remarques := morceaux.Length > 1 ? StrReplace(morceaux[2], "|", "`n") : ""
    g := Gui("+AlwaysOnTop +ToolWindow -MinimizeBox -MaximizeBox", "Compagnon - Mettre à jour le groupe ?")
    g.BackColor := "2B1A0E"
    g.MarginX := 18
    g.MarginY := 14
    g.SetFont("s10 bold cD9B25F", "Segoe UI")
    g.Add("Text", "w380", "Appliquer ces changements au groupe ?")
    g.SetFont("s10 norm cF1E6C8", "Segoe UI")
    g.Add("Text", "y+8 w380", changements)
    if (remarques != "") {
        g.SetFont("s9 norm cC9B98A", "Segoe UI")
        g.Add("Text", "y+8 w380", remarques)
    }
    g.SetFont("s10 norm cDefault", "Segoe UI")
    oui := g.Add("Button", "y+14 w120 Default", "Appliquer")
    non := g.Add("Button", "x+10 w120", "Annuler")
    oui.OnEvent("Click", (*) => ReponseConfirmation(g, true))
    non.OnEvent("Click", (*) => ReponseConfirmation(g, false))
    g.OnEvent("Close", (*) => ReponseConfirmation(g, false))
    g.OnEvent("Escape", (*) => ReponseConfirmation(g, false))
    fenConfirm := g
    g.Show("AutoSize NoActivate")        ; ne vole pas le focus au jeu
    try WinMoveTop("ahk_id " g.Hwnd)
}

ReponseConfirmation(g, ok) {
    global fenConfirm
    try g.Destroy()
    try {
        if (ObjPtr(fenConfirm) = ObjPtr(g))
            fenConfirm := ""
    }
    try Envoyer('{"type":"capture-reponse","ok":' (ok ? "true" : "false") '}')
}
