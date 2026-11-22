/**
 * The commerce labels: every text of the old juicebox's commerce dictionary, in every language it has; then the words
 * the lib's screens use that it lacks, with the texts the old juicebox's other dictionaries have for them; then the
 * words the old screens wrote into their templates, with the same text in every language, as the old screens showed
 * them. Last, the two words no old dictionary has a text for (select_start_date, error_saving_changes), in English
 * only. A word without a text in the admin's language shows as `@key`.
 */
export const commerceDictionary: Record<string, Record<string, string>> = {
  "entities": {
    "en_GB": "Customer",
    "de_DE": "Kunde",
    "hr_HR": "Kupci",
    "ru_RU": "Клиент",
    "da_DK": "Kunde"
  },
  "contingents": {
    "en_GB": "Contingent",
    "de_DE": "Kontingente",
    "hr_HR": "Kontingenti",
    "ru_RU": "Контингент",
    "da_DK": "Kontingent"
  },
  "tickets": {
    "en_GB": "Tickets",
    "de_DE": "Meine Tickets",
    "hr_HR": "Karte",
    "ru_RU": "Билеты",
    "da_DK": "Billetter"
  },
  "customers": {
    "en_GB": "Customers",
    "ru_RU": "Клиенты",
    "hr_HR": "Kupci",
    "de_DE": "Kunden",
    "cs_CZ": "",
    "sk_SK": "",
    "da_DK": "Kunder"
  },
  "quantity": {
    "en_GB": "Quantity",
    "de_DE": "Menge",
    "hr_HR": "Količina",
    "ru_RU": "Количество",
    "da_DK": "Mængde"
  },
  "fees": {
    "en_GB": "Fees",
    "de_DE": "Gebühren"
  },
  "amount": {
    "en_GB": "Amount",
    "de_DE": "Total",
    "hr_HR": "Iznos",
    "ru_RU": "Сумма",
    "da_DK": "Total"
  },
  "title": {
    "en_GB": "Title",
    "hr_HR": "Naslov",
    "ru_RU": "Название",
    "de_DE": "Titel",
    "da_DK": "Titel"
  },
  "asset_name": {
    "en_GB": "Unique Asset Identifier (Asset name)",
    "de_DE": "Asset Name",
    "ru_RU": "Unique Asset Identifier (Asset name)",
    "hr_HR": "",
    "da_DK": "Unikt aktiv navn"
  },
  "action": {
    "en_GB": "Action",
    "de_DE": "Aktionen",
    "hr_HR": "Akcija",
    "ru_RU": "Действие",
    "da_DK": "Handlinger"
  },
  "cancel": {
    "en_GB": "Cancel",
    "de_DE": "Abbrechen",
    "hr_HR": "Odustani",
    "ru_RU": "Отмена",
    "da_DK": "Afbryd"
  },
  "create_contingent": {
    "en_GB": "Create contingent",
    "de_DE": "Kontingent erstellen",
    "ru_RU": "Создать контингент",
    "hr_HR": "",
    "da_DK": "Opret nyt kontingent"
  },
  "name": {
    "en_GB": "Name",
    "de_DE": "Name",
    "hr_HR": "Ime",
    "ru_RU": "Имя",
    "da_DK": "Navn"
  },
  "comments": {
    "en_GB": "Comments",
    "de_DE": "Kommentare",
    "hr_HR": "Komentari",
    "ru_RU": "Комментарии",
    "da_DK": "Kommentar"
  },
  "channel_type": {
    "en_GB": "Channel type",
    "de_DE": "Channel type",
    "ru_RU": "Тип канала",
    "hr_HR": "",
    "da_DK": "Kanal type"
  },
  "channel": {
    "en_GB": "Channel",
    "de_DE": "Channel",
    "ru_RU": "Канал",
    "hr_HR": "",
    "da_DK": "Kanal  "
  },
  "add": {
    "en_GB": "Add",
    "de_DE": "Hinzufügen",
    "hr_HR": "Dodaj",
    "ru_RU": "Добавить",
    "da_DK": "Tilføj"
  },
  "create": {
    "en_GB": "Create",
    "de_DE": "Erstellen",
    "hr_HR": "Stvori",
    "ru_RU": "Создать",
    "da_DK": "Opret"
  },
  "add_new": {
    "en_GB": "Add new",
    "de_DE": "Neu",
    "hr_HR": "Dodaj novi",
    "ru_RU": "Добавить новый",
    "da_DK": "Tilføj ny"
  },
  "save": {
    "en_GB": "Save",
    "de_DE": "Speichern",
    "hr_HR": "Spremi",
    "ru_RU": "Сохранить",
    "da_DK": "Gem"
  },
  "template": {
    "en_GB": "Template",
    "de_DE": "Vorlage",
    "ru_RU": "Шаблон",
    "hr_HR": "",
    "da_DK": "Skabelon"
  },
  "update_template": {
    "en_GB": "Update template",
    "de_DE": "Vorlage aktualisieren",
    "ru_RU": "Обновить шаблон",
    "hr_HR": "",
    "da_DK": "Opdater skabelon"
  },
  "details": {
    "en_GB": "Details",
    "de_DE": "Details",
    "hr_HR": "Detalji",
    "ru_RU": "Детали",
    "da_DK": "Detaljer"
  },
  "wallet": {
    "en_GB": "Wallet",
    "de_DE": "Wallet",
    "hr_HR": "Novčanik",
    "ru_RU": "Кошелёк",
    "da_DK": "Wallet"
  },
  "user": {
    "en_GB": "User",
    "de_DE": "Benutzer",
    "hr_HR": "Korisnik",
    "ru_RU": "Пользователь",
    "da_DK": "Bruger"
  },
  "enter_name": {
    "en_GB": "You must enter a name",
    "de_DE": "Sie müssen einen Namen eingeben",
    "ru_RU": "Вы должны ввести имя",
    "hr_HR": "",
    "da_DK": "Der skal angives et navn"
  },
  "invoice_payment": {
    "en_GB": "Invoice payment",
    "de_DE": "Zahlung auf Rechnung"
  },
  "invoice-payment": {
    "en_GB": "Invoice payment",
    "de_DE": "Zahlung auf Rechnung"
  },
  "payed": {
    "en_GB": "Payed",
    "de_DE": "Bezahlt"
  },
  "close": {
    "en_GB": "Close",
    "de_DE": "Schließen",
    "hr_HR": "Zatvori",
    "ru_RU": "Закрыть",
    "da_DK": "Luk"
  },
  "invalid_quantity": {
    "en_GB": "Please enter a valid quantity",
    "de_DE": "Bitte gültige Menge eingeben",
    "ru_RU": "Пожалуйста, введите допустимое количество",
    "hr_HR": "",
    "da_DK": "Venligst angiv en gyldig mængde"
  },
  "delete": {
    "en_GB": "Delete",
    "de_DE": "Entfernen",
    "hr_HR": "Obriši",
    "ru_RU": "Удалить",
    "da_DK": "Slet"
  },
  "state": {
    "en_GB": "State",
    "hr_HR": "Stanje",
    "ru_RU": "Состояние",
    "de_DE": "Status",
    "da_DK": "Status"
  },
  "type": {
    "en_GB": "Type",
    "hr_HR": "Tip",
    "ru_RU": "Тип",
    "de_DE": "Typ",
    "da_DK": "Type"
  },
  "total_price": {
    "en_GB": "Total price",
    "hr_HR": "Ukupna cijena",
    "ru_RU": "Общая цена",
    "de_DE": "Gesamtpreis",
    "da_DK": "Samlet pris"
  },
  "volume": {
    "en_GB": "Volume",
    "hr_HR": "Volumen",
    "ru_RU": "Объем",
    "de_DE": "Volumen",
    "da_DK": "Volumen"
  },
  "article": {
    "en_GB": "Article",
    "hr_HR": "Artikl",
    "ru_RU": "Артикул",
    "de_DE": "Artikel",
    "da_DK": "Artikel"
  },
  "org_name": {
    "en_GB": "Organisation name",
    "hr_HR": "Ime organizacije",
    "ru_RU": "Название организации",
    "de_DE": "Organisation",
    "da_DK": "Organisationsnavn"
  },
  "firstname": {
    "en_GB": "Firstname",
    "hr_HR": "Ime",
    "ru_RU": "Имя",
    "de_DE": "Vorname",
    "da_DK": "Fornavn"
  },
  "lastname": {
    "en_GB": "Lastname",
    "hr_HR": "Prezime",
    "ru_RU": "фамилия",
    "de_DE": "Nachname",
    "da_DK": "Efternavn"
  },
  "email": {
    "en_GB": "Email",
    "hr_HR": "Email",
    "ru_RU": "Эл. почта",
    "de_DE": "Email",
    "da_DK": "Email"
  },
  "billingAddress": {
    "en_GB": "Billing Address",
    "hr_HR": "Billing Address",
    "ru_RU": "Адрес для выставления счета",
    "de_DE": "Rechnungsadresse",
    "da_DK": "Faktureringsadresse"
  },
  "shippingAddress": {
    "en_GB": "Shipping Address",
    "hr_HR": "Shipping Address",
    "ru_RU": "Адрес доставки",
    "de_DE": "Lieferadresse",
    "da_DK": "Leveringsadresse"
  },
  "order_id": {
    "en_GB": "OrderID",
    "hr_HR": "Broj narudžbe",
    "ru_RU": "OrderID",
    "de_DE": "ID",
    "da_DK": "Ordre ID"
  },
  "amount_of_items": {
    "en_GB": "Amount of items",
    "hr_HR": "Broj stavki",
    "ru_RU": "Количество позиций",
    "de_DE": "Menge",
    "da_DK": "Antal varer"
  },
  "commerce_type": {
    "en_GB": "Commerce Type",
    "hr_HR": "Commerce Type",
    "ru_RU": "Тип торговли",
    "de_DE": "Bestellungstyp",
    "da_DK": "Bestillingsart"
  },
  "commerce_state": {
    "en_GB": "Commerce State",
    "hr_HR": "Commerce State",
    "ru_RU": "Commerce State",
    "de_DE": "Status",
    "da_DK": "Status"
  },
  "payment_method": {
    "en_GB": "Payment Method",
    "hr_HR": "Način plaćanja",
    "ru_RU": "Payment Method",
    "de_DE": "Zahlungsmethode",
    "da_DK": "Payment Method"
  },
  "change_state": {
    "en_GB": "Change state",
    "hr_HR": "Promjeni stanje",
    "ru_RU": "Изменить состояние",
    "de_DE": "Ändern",
    "da_DK": "Ændre"
  },
  "items": {
    "en_GB": "Items",
    "hr_HR": "Stavke",
    "ru_RU": "Элементы",
    "de_DE": "Elemente",
    "da_DK": "Varer"
  },
  "customer": {
    "en_GB": "Customer",
    "hr_HR": "Kupac",
    "ru_RU": "Клиент",
    "de_DE": "Kunde",
    "da_DK": "Kunde"
  },
  "commerces": {
    "en_GB": "Commerces",
    "hr_HR": "Commerces",
    "ru_RU": "Коммерции",
    "de_DE": "Bestellungen",
    "da_DK": "Bestilling "
  },
  "customer_email": {
    "en_GB": "Customer email",
    "hr_HR": "Email kupca",
    "ru_RU": "Е-мейл клиента",
    "de_DE": "Email",
    "da_DK": "Email"
  },
  "item_id": {
    "en_GB": "Item ID",
    "hr_HR": "ID stavke",
    "ru_RU": "ID товара",
    "de_DE": "Element-ID",
    "da_DK": "Vare ID"
  },
  "price": {
    "en_GB": "Price",
    "hr_HR": "Cijena",
    "ru_RU": "Цена",
    "de_DE": "Preis",
    "da_DK": "Pris"
  },
  "search_commerce_type": {
    "en_GB": "Search commerce type",
    "hr_HR": "Pretraži po tipu",
    "ru_RU": "Поиск по типу",
    "de_DE": "Bestelltyp durchsuchen",
    "da_DK": "Søg bestillingsart"
  },
  "search_commerce_state": {
    "en_GB": "Search commerce state",
    "hr_HR": "Pretraži po stanju",
    "ru_RU": "Поиск по состоянию",
    "de_DE": "Bestellstatus suchen",
    "da_DK": "Bestillings status"
  },
  "listing": {
    "en_GB": "Listing",
    "hr_HR": "Svi commerces",
    "ru_RU": "Listing",
    "de_DE": "Alle Bestellungen",
    "da_DK": "Fortegnelse"
  },
  "hide_states": {
    "en_GB": "Hide states",
    "de_DE": "Status ausblenden"
  },
  "cart": {
    "en_GB": "Cart",
    "de_DE": "Warenkorb"
  },
  "order": {
    "en_GB": "Order",
    "de_DE": "Bestellung"
  },
  "fiscalisation": {
    "en_GB": "Fiscalization",
    "hr_HR": "Fiskalizacija",
    "ru_RU": "Fiscalization",
    "de_DE": "Fiskalisierung",
    "da_DK": "Fiskalisering"
  },
  "zki_failed": {
    "en_GB": "ZKI failed",
    "hr_HR": "Neuspješan ZKI",
    "ru_RU": "ZKI failed",
    "de_DE": "",
    "da_DK": " "
  },
  "number": {
    "en_GB": "Number",
    "hr_HR": "Broj",
    "ru_RU": "Номер",
    "de_DE": "Nr.",
    "da_DK": "Nr."
  },
  "date": {
    "en_GB": "Date",
    "hr_HR": "Datum",
    "ru_RU": "Дата",
    "de_DE": "Datum",
    "da_DK": "Dato"
  },
  "jir": {
    "en_GB": "JIR",
    "hr_HR": "JIR",
    "ru_RU": "JIR",
    "de_DE": "",
    "da_DK": "JIR"
  },
  "zki": {
    "en_GB": "ZKI",
    "hr_HR": "ZKI",
    "ru_RU": "ZKI",
    "de_DE": "",
    "da_DK": "ZKI"
  },
  "delivery": {
    "en_GB": "Delivery",
    "de_DE": "Zustellung",
    "hr_HR": "Dostava",
    "ru_RU": "Delivery",
    "da_DK": "Levering "
  },
  "vat": {
    "en_GB": "VAT",
    "de_DE": "MwSt.",
    "hr_HR": "OIB",
    "ru_RU": "VAT",
    "da_DK": "Moms"
  },
  "phone": {
    "en_GB": "Phone",
    "de_DE": "Telefon",
    "hr_HR": "Telefon",
    "ru_RU": "Phone",
    "da_DK": "Telefon"
  },
  "select_commerce_workflow": {
    "en_GB": "Select commerce workflow",
    "de_DE": "Filter der Bestellung auswählen",
    "hr_HR": "Izaberite tijek rada",
    "ru_RU": "Select commerce workflow",
    "da_DK": "Vælg handelsworkflow"
  },
  "reset_filters": {
    "en_GB": " Reset filters",
    "de_DE": "Filter zurücksetzen",
    "hr_HR": " Resetiraj filtere",
    "ru_RU": "",
    "da_DK": "Nulstil filter"
  },
  "add_item": {
    "en_GB": "Add item",
    "hr_HR": "Dodaj artikl",
    "de_DE": "Element hinzufügen",
    "ru_RU": "",
    "da_DK": "Tilføj element"
  },
  "create_commerce": {
    "en_GB": "Create new",
    "hr_HR": "Stvori novi",
    "de_DE": "Erstellen",
    "ru_RU": "",
    "da_DK": "Opret ny"
  },
  "attributes": {
    "en_GB": "Attributes",
    "hr_HR": "Atributi",
    "de_DE": "Attribute",
    "ru_RU": "",
    "da_DK": "Egenskaber"
  },
  "add_attribute": {
    "en_GB": "Add attribute",
    "hr_HR": "Dodaj atribut",
    "de_DE": "Hinzufügen",
    "ru_RU": "",
    "da_DK": "Tilføj egenskab"
  },
  "required": {
    "en_GB": "Required",
    "hr_HR": "Obavezno",
    "de_DE": "Pflichtfeld",
    "ru_RU": "",
    "da_DK": "Påkrævet felt"
  },
  "label": {
    "en_GB": "Label",
    "hr_HR": "Oznaka",
    "de_DE": "Bezeichnung",
    "ru_RU": "",
    "da_DK": "Betegnelse"
  },
  "error_changing_state": {
    "en_GB": "Error changing state",
    "de_DE": "Error changing state",
    "da_DK": "Fejl ved skifte af tilstand"
  },
  "success": {
    "en_GB": "Success",
    "de_DE": "Erfolg",
    "da_DK": "Succes"
  },
  "error": {
    "en_GB": "Error",
    "de_DE": "Fehler",
    "da_DK": "Fejl  "
  },
  "updated_state": {
    "en_GB": "State updated",
    "de_DE": "Status aktualisiert",
    "da_DK": "Status opdateret"
  },
  "must_include_name": {
    "en_GB": "Must include name",
    "hr_HR": "Must include name",
    "de_DE": "Muss Namen enthalten",
    "ru_RU": "",
    "da_DK": "Skal indeholde et navn"
  },
  "must_include_label": {
    "en_GB": "Must include label",
    "hr_HR": "Must include label",
    "de_DE": "Must include label",
    "ru_RU": "",
    "da_DK": "Skal indeholde betegnelse"
  },
  "enter_values_separated_by_comma": {
    "en_GB": "Entered values must be separated with comma",
    "hr_HR": "Entered values must be separated with comma",
    "de_DE": "Eingegebene Werte müssen durch Komma getrennt sein",
    "ru_RU": "",
    "da_DK": "Indtastede værdier skal adskilles med komma"
  },
  "updated_attribute": {
    "en_GB": "Attributes updated",
    "hr_HR": "Attributes updated",
    "de_DE": "Eigenschaften aktualisiert",
    "ru_RU": "",
    "da_DK": "Egenskaber"
  },
  "state-logs": {
    "hr_HR": "State logs",
    "de_DE": "Statusprotokoll",
    "en_GB": "State logs",
    "ru_RU": "",
    "da_DK": "Status log"
  },
  "timestamp": {
    "hr_HR": "Timestamp",
    "de_DE": "Zeitpunkt",
    "en_GB": "Timestamp",
    "ru_RU": "",
    "da_DK": "Tidsstempel"
  },
  "order_number": {
    "hr_HR": "Broj narudžbe",
    "de_DE": "Bestellnummer",
    "en_GB": "Order number",
    "ru_RU": "Order number",
    "da_DK": "Order number"
  },
  "invoice_number": {
    "hr_HR": "Broj računa",
    "de_DE": "Rechnungsnummer",
    "en_GB": "Invoice number",
    "ru_RU": "Invoice number",
    "da_DK": "Invoice number"
  },
  "result": {
    "hr_HR": "Result",
    "de_DE": "Ergebnis",
    "en_GB": "Result",
    "ru_RU": "",
    "da_DK": "Resultat"
  },
  "purchases": {
    "hr_HR": "Kupnje",
    "de_DE": "Käufe",
    "en_GB": "Purchases",
    "ru_RU": "Purchases",
    "da_DK": "Purchases"
  },
  "open_customer": {
    "hr_HR": "Otvori kupca",
    "de_DE": "Zum Kunden",
    "en_GB": "Open customer",
    "ru_RU": "Open customer",
    "da_DK": "Open customer"
  },
  "print_invoice": {
    "hr_HR": "Isprintaj račun",
    "de_DE": "Rechnung ausgeben",
    "en_GB": "Print invoice",
    "ru_RU": "Print invoice",
    "da_DK": "Print invoice"
  },
  "print": {
    "hr_HR": "Isprintaj",
    "de_DE": "Print",
    "en_GB": "Print",
    "ru_RU": "Print",
    "da_DK": "Print"
  },
  "customer_number": {
    "hr_HR": "Broj korisnika",
    "de_DE": "Kundennummer",
    "en_GB": "Customer number"
  },
  "customer_lastname": {
    "hr_HR": "Prezime korisnika",
    "de_DE": "Nachname",
    "en_GB": "Customer lastname"
  },
  "actions": {
    "hr_HR": "Akcije",
    "de_DE": "Aktionen",
    "en_GB": "Actions"
  },
  "discount": {
    "hr_HR": "Popust",
    "de_DE": "Rabatt",
    "en_GB": "Discount"
  },
  "item_deleted": {
    "en_GB": "Item deleted",
    "de_DE": "Item gelöscht",
    "da_DK": "Item slettet",
    "hr_HR": ""
  },
  "are_you_sure_you_want_to_delete_item": {
    "en_GB": "Are you sure you want to delete item",
    "de_DE": "Sind Sie sicher, dass Sie das Element löschen möchten"
  },
  "item_delete_failed": {
    "en_GB": "Item delete failed",
    "de_DE": "Item löschen fehlgeschlagen",
    "da_DK": "Item kunne ikke slettes",
    "hr_HR": ""
  },
  "offer": {
    "en_GB": "Offer",
    "de_DE": "Angebot"
  },
  "invalid-price": {
    "de_DE": "Der gewünschte Betrag liegt außerhalb des vom Anbieter definierten Mindest- oder Maximalbetrages.",
    "en_GB": "The desired amount is outside the minimum or maximum amount defined by the provider."
  },
  "description": {
    "en_GB": "Description",
    "de_DE": "Beschreibung"
  },
  "payment:prepared": {
    "en_GB": "Payment Prepared",
    "de_DE": "Zahlung vorbereitet"
  },
  "payment:failed": {
    "en_GB": "Payment Failed",
    "de_DE": "Zahlung fehlgeschlagen"
  },
  "payment:processed": {
    "en_GB": "Payment Processed",
    "de_DE": "Zahlung verarbeitet"
  },
  "approved": {
    "en_GB": "Approved",
    "de_DE": "Genehmigt"
  },
  "pending-approval": {
    "en_GB": "Pending approval",
    "de_DE": "Genehmigung ausstehend"
  },
  "approved-vendor": {
    "en_GB": "Approved (Vendor)",
    "de_DE": "Genehmigt (Anbieter)"
  },
  "distribute-payment": {
    "en_GB": "Distribute Payment",
    "de_DE": "Zahlung verteilen"
  },
  "completed": {
    "en_GB": "Completed",
    "de_DE": "Abgeschlossen"
  },
  "canceled": {
    "en_GB": "Canceled",
    "de_DE": "Abgebrochen"
  },
  "stock:processed": {
    "en_GB": "Stock procesed",
    "de_DE": "Bestände verarbeitet"
  },
  "stock:shipped": {
    "en_GB": "Stock shipped",
    "de_DE": "Bestände versandt"
  },
  "send-invoice": {
    "en_GB": "Send invoice",
    "de_DE": "Rechnung versandt"
  },
  "submit": {
    "en_GB": "Submit",
    "de_DE": "Absenden"
  },
  "personalisation": {
    "en_GB": "Personalisation",
    "de_DE": "Personalisierung"
  },
  "sold_by_user": {
    "en_GB": "Sold by User",
    "de_DE": "Verkauft durch Benutzer"
  },
  "stripe-payments": {
    "en_GB": "Stripe Payment",
    "de_DE": "Stripe Zahlung"
  },
  "zero-payments": {
    "en_GB": "Free Payment",
    "de_DE": "Gratis Zahlung"
  },
  "cash-payments": {
    "en_GB": "Cash Payment",
    "de_DE": "Barzahlung"
  },
  "paypal-payments": {
    "en_GB": "Paypal Payment",
    "de_DE": "Paypal Zahlung"
  },
  "hide_checkout_v2": {
    "en_GB": "Hide Checkout V2",
    "de_DE": "Hide Checkout V2"
  },
  "change_state_explained": {
    "en_GB": "For manual orders with a manual payment process, please select the state \"Payment prepared\" after the state \"Order\"",
    "de_DE": "Bei manuellen Bestellungen mit manuellem Zahlvorgang bitte wählen Sie nach dem Status \"Bestellung\" den Status \"Zahlung vorbereitet\"."
  },
  "available": {
    "en_GB": "Available",
    "de_DE": "Verfügbar",
    "hr_HR": "Dostupno"
  },
  "city": {
    "en_GB": "City",
    "de_DE": "Stadt",
    "cs_CZ": "City",
    "sk_SK": "City",
    "da_DK": "By",
    "sv_SE": "Stad",
    "fi_FI": "Kaupunki"
  },
  "country": {
    "en_GB": "Country",
    "de_DE": "Land",
    "cs_CZ": "Country",
    "sk_SK": "Country",
    "da_DK": "Land",
    "sv_SE": "Land",
    "fi_FI": "Maa"
  },
  "must_select_type": {
    "en_GB": "You must select a type",
    "ru_RU": "Должен быть указан тип",
    "hr_HR": "Morate odabrati tip",
    "de_DE": "Sie müssen einen Typ auswählen",
    "cs_CZ": "",
    "sk_SK": "",
    "da_DK": "Der skal vælges en type",
    "sv_SE": "Typ måste väljas",
    "fi_FI": "Sinun on valittava tyyppi"
  },
  "no-more-assets": {
    "de_DE": "Es sind keine Assets dieses Elements mehr verfügbar. Prüfen Sie die Bestände.",
    "en_GB": "No more assets of this element available. Please check stocks."
  },
  "no_data_to_display": {
    "en_GB": "No data to display",
    "de_DE": "Keine Daten verfügbar",
    "hr_HR": "",
    "da_DK": "Ingen data at vise",
    "sv_SE": "Inga data att visa",
    "fi_FI": "Ei näytettävää dataa"
  },
  "postcode": {
    "en_GB": "Postcode",
    "de_DE": "Postleitzahl",
    "cs_CZ": "Postcode",
    "sk_SK": "Postcode",
    "da_DK": "Postnummer",
    "sv_SE": "Postnummer",
    "fi_FI": "Postinumero"
  },
  "selected": {
    "en_GB": "Selected",
    "de_DE": "Selected",
    "cs_CZ": "Selected",
    "sk_SK": "Selected",
    "da_DK": "Selected",
    "sv_SE": "Selected",
    "fi_FI": "Selected"
  },
  "street": {
    "en_GB": "Street",
    "de_DE": "Straße",
    "cs_CZ": "Street",
    "sk_SK": "Street",
    "da_DK": "Gade",
    "sv_SE": "Gata",
    "fi_FI": "Street"
  },
  "time": {
    "en_GB": "Time",
    "de_DE": "Öffnungszeiten",
    "hr_HR": "Vrijeme"
  },
  "updated": {
    "en_GB": "Updated",
    "de_DE": "Aktualisiert",
    "cs_CZ": "Updated",
    "sk_SK": "Updated",
    "da_DK": "Opdateret",
    "sv_SE": "Uppdaterad",
    "fi_FI": "Päivitetty"
  },
  "ok": {
    "en_GB": "Okay",
    "de_DE": "Ok",
    "sv_SE": "Ok",
    "fi_FI": "Ok",
    "da_DK": "Ok"
  },
  "invalid_field_name": {
    "en_GB": "Invalid field name, please use only letters in lowercase and numbers.",
    "de_DE": "Invalid field name, please use only letters in lowercase and numbers.",
    "hr_HR": "Invalid field name, please use only letters in lowercase and numbers.",
    "ru_RU": "Invalid field name, please use only letters in lowercase and numbers.",
    "da_DK": "Invalid field name, please use only letters in lowercase and numbers."
  },
  "fees_explained": {
    "en_GB": "Platform fee + payment fee + article fee (in €)",
    "de_DE": "Platform fee + payment fee + article fee (in €)",
    "hr_HR": "Platform fee + payment fee + article fee (in €)",
    "ru_RU": "Platform fee + payment fee + article fee (in €)",
    "da_DK": "Platform fee + payment fee + article fee (in €)"
  },
  "platform": {
    "en_GB": "Platform",
    "de_DE": "Platform",
    "hr_HR": "Platform",
    "ru_RU": "Platform",
    "da_DK": "Platform"
  },
  "personalisation_firstname": {
    "en_GB": "Vorname",
    "de_DE": "Vorname",
    "hr_HR": "Vorname",
    "ru_RU": "Vorname",
    "da_DK": "Vorname"
  },
  "personalisation_lastname": {
    "en_GB": "Nachname",
    "de_DE": "Nachname",
    "hr_HR": "Nachname",
    "ru_RU": "Nachname",
    "da_DK": "Nachname"
  },
  "personalisation_email": {
    "en_GB": "E-Mail Adresse",
    "de_DE": "E-Mail Adresse",
    "hr_HR": "E-Mail Adresse",
    "ru_RU": "E-Mail Adresse",
    "da_DK": "E-Mail Adresse"
  },
  "personalisation_phone": {
    "en_GB": "Tel.-Nr.",
    "de_DE": "Tel.-Nr.",
    "hr_HR": "Tel.-Nr.",
    "ru_RU": "Tel.-Nr.",
    "da_DK": "Tel.-Nr."
  },
  "enter_persons": {
    "en_GB": "Bitte Personenanzahl eingeben",
    "de_DE": "Bitte Personenanzahl eingeben",
    "hr_HR": "Bitte Personenanzahl eingeben",
    "ru_RU": "Bitte Personenanzahl eingeben",
    "da_DK": "Bitte Personenanzahl eingeben"
  },
  "select_start_date": {
    "en_GB": "Select start date"
  },
  "error_saving_changes": {
    "en_GB": "Error saving changes"
  }
};
