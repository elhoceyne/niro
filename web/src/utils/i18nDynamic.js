import i18n from "@/config/i18n.js";

function currentLang() {
  const lng = (i18n.language || "en").toLowerCase();
  if (lng.startsWith("ar")) return "ar";
  if (lng.startsWith("fr")) return "fr";
  return "en";
}

const ROLE_LABELS = {
  admin: { en: "Admin", fr: "Administrateur", ar: "مدير عام" },
  "sub-admin": { en: "Sub-Admin", fr: "Sous-administrateur", ar: "نائب مدير" },
  owner: { en: "Owner", fr: "Propriétaire", ar: "المالك" },
  employee: { en: "Employee", fr: "Employé", ar: "موظف" },
  teacher: { en: "Teacher", fr: "Enseignant", ar: "أستاذ" },
  student: { en: "Student", fr: "Étudiant", ar: "طالب" },
  parent: { en: "Parent", fr: "Parent", ar: "ولي أمر" },
  supervisor: { en: "Parent", fr: "Parent", ar: "ولي أمر" },
  client: { en: "Client", fr: "Client", ar: "عميل" },
  member: { en: "Member", fr: "Membre", ar: "عضو" },
};

const STATUS_LABELS = {
  active: { en: "Active", fr: "Actif", ar: "نشط" },
  trial: { en: "Trial", fr: "Essai", ar: "تجريبي" },
  suspended: { en: "Suspended", fr: "Suspendu", ar: "موقوف" },
  paused: { en: "Paused", fr: "En pause", ar: "متوقف" },
  pending: { en: "Pending", fr: "En attente", ar: "قيد الانتظار" },
  paid: { en: "Paid", fr: "Payé", ar: "مدفوع" },
  unpaid: { en: "Unpaid", fr: "Impayé", ar: "غير مدفوع" },
  partial: { en: "Partial", fr: "Partiel", ar: "دفع جزئي" },
  cancelled: { en: "Cancelled", fr: "Annulé", ar: "ملغى" },
  canceled: { en: "Cancelled", fr: "Annulé", ar: "ملغى" },
  confirmed: { en: "Confirmed", fr: "Confirmé", ar: "مؤكد" },
  completed: { en: "Completed", fr: "Terminé", ar: "مكتمل" },
  ended: { en: "Ended", fr: "Terminée", ar: "منتهية" },
  ongoing: { en: "Ongoing", fr: "En cours", ar: "جارية" },
  stopped: { en: "Stopped", fr: "Arrêté", ar: "متوقف" },
  present: { en: "Present", fr: "Présent", ar: "حاضر" },
  absent: { en: "Absent", fr: "Absent", ar: "غائب" },
  late: { en: "Late", fr: "En retard", ar: "متأخر" },
  approved: { en: "Approved", fr: "Approuvé", ar: "مقبول" },
  rejected: { en: "Rejected", fr: "Rejeté", ar: "مرفوض" },
  published: { en: "Published", fr: "Publié", ar: "منشور" },
  draft: { en: "Draft", fr: "Brouillon", ar: "مسودة" },
  reserved: { en: "Reserved", fr: "Réservé", ar: "محجوز" },
  available: { en: "Available", fr: "Disponible", ar: "متاح" },
  delivered: { en: "Delivered", fr: "Livré", ar: "تم التسليم" },
  processing: { en: "Processing", fr: "En traitement", ar: "قيد المعالجة" },
};

const PLAN_LABELS = {
  starter: { en: "Starter", fr: "Starter", ar: "الأساسية" },
  pro: { en: "Growth", fr: "Croissance", ar: "النمو" },
  growth: { en: "Growth", fr: "Croissance", ar: "النمو" },
  elearn: { en: "E-Learn", fr: "E-Learn", ar: "التعليم الإلكتروني" },
  enterprise: { en: "Enterprise", fr: "Entreprise", ar: "المؤسسات" },
};

const SCOPE_LABELS = {
  department: { en: "Per Department", fr: "Par département", ar: "لكل قسم" },
  global: { en: "Global Shared", fr: "Partagé globalement", ar: "مشترك بالمدرسة" },
  mixed: { en: "Mixed", fr: "Mixte", ar: "مختلط" },
};

const GENDER_LABELS = {
  male: { en: "Male", fr: "Homme", ar: "ذكر" },
  female: { en: "Female", fr: "Femme", ar: "أنثى" },
};

const DAY_LABELS = {
  saturday: { en: "Saturday", fr: "Samedi", ar: "السبت" },
  sunday: { en: "Sunday", fr: "Dimanche", ar: "الأحد" },
  monday: { en: "Monday", fr: "Lundi", ar: "الإثنين" },
  tuesday: { en: "Tuesday", fr: "Mardi", ar: "الثلاثاء" },
  wednesday: { en: "Wednesday", fr: "Mercredi", ar: "الأربعاء" },
  thursday: { en: "Thursday", fr: "Jeudi", ar: "الخميس" },
  friday: { en: "Friday", fr: "Vendredi", ar: "الجمعة" },
};

const MONTH_NAMES = {
  1: { en: "January", fr: "Janvier", ar: "جانفي" },
  2: { en: "February", fr: "Février", ar: "فيفري" },
  3: { en: "March", fr: "Mars", ar: "مارس" },
  4: { en: "April", fr: "Avril", ar: "أفريل" },
  5: { en: "May", fr: "Mai", ar: "ماي" },
  6: { en: "June", fr: "Juin", ar: "جوان" },
  7: { en: "July", fr: "Juillet", ar: "جويلية" },
  8: { en: "August", fr: "Août", ar: "أوت" },
  9: { en: "September", fr: "Septembre", ar: "سبتمبر" },
  10: { en: "October", fr: "Octobre", ar: "أكتوبر" },
  11: { en: "November", fr: "Novembre", ar: "نوفمبر" },
  12: { en: "December", fr: "Décembre", ar: "ديسمبر" },
};

const FIELD_LABELS = {
  "this field": { fr: "Ce champ", ar: "هذا الحقل" },
  "first name": { fr: "Le prénom", ar: "الاسم الأول" },
  "last name": { fr: "Le nom", ar: "اللقب" },
  "family name": { fr: "Le nom de famille", ar: "اللقب" },
  email: { fr: "L'adresse e-mail", ar: "البريد الإلكتروني" },
  password: { fr: "Le mot de passe", ar: "كلمة المرور" },
  "password confirmation": { fr: "La confirmation du mot de passe", ar: "تأكيد كلمة المرور" },
  "phone number": { fr: "Le numéro de téléphone", ar: "رقم الهاتف" },
  birthdate: { fr: "La date de naissance", ar: "تاريخ الميلاد" },
  birthplace: { fr: "Le lieu de naissance", ar: "مكان الميلاد" },
  address: { fr: "L'adresse", ar: "العنوان" },
  amount: { fr: "Le montant", ar: "المبلغ" },
  value: { fr: "La valeur", ar: "القيمة" },
  date: { fr: "La date", ar: "التاريخ" },
  title: { fr: "Le titre", ar: "العنوان" },
  name: { fr: "Le nom", ar: "الاسم" },
  "school name": { fr: "Le nom de l'école", ar: "اسم المدرسة" },
  "department name": { fr: "Le nom du département", ar: "اسم القسم" },
};

const EXACT_MESSAGES = {
  "Email is required": { fr: "L'adresse e-mail est requise", ar: "البريد الإلكتروني مطلوب" },
  "Enter a valid email address": {
    fr: "Veuillez saisir une adresse e-mail valide",
    ar: "يرجى إدخال بريد إلكتروني صالح",
  },
  "Phone number is required": {
    fr: "Le numéro de téléphone est requis",
    ar: "رقم الهاتف مطلوب",
  },
  "Enter a valid phone number": {
    fr: "Veuillez saisir un numéro de téléphone valide",
    ar: "يرجى إدخال رقم هاتف صالح",
  },
  "Phone number is too long": {
    fr: "Le numéro de téléphone est trop long",
    ar: "رقم الهاتف طويل جداً",
  },
  "Password is required": {
    fr: "Le mot de passe est requis",
    ar: "كلمة المرور مطلوبة",
  },
  "Password must be at least 6 characters": {
    fr: "Le mot de passe doit contenir au moins 6 caractères",
    ar: "يجب أن تتكون كلمة المرور من 6 أحرف على الأقل",
  },
  "Passwords do not match": {
    fr: "Les mots de passe ne correspondent pas",
    ar: "كلمتا المرور غير متطابقتين",
  },
  "Select your academic level": {
    fr: "Sélectionnez votre niveau scolaire",
    ar: "يرجى اختيار المستوى الدراسي",
  },
  "Please check the highlighted fields.": {
    fr: "Veuillez vérifier les champs indiqués.",
    ar: "يرجى التحقق من الحقول المحددة.",
  },
  "An unexpected error occurred.": {
    fr: "Une erreur inattendue est survenue.",
    ar: "حدث خطأ غير متوقع.",
  },
  "Request failed. Please try again.": {
    fr: "La requête a échoué. Veuillez réessayer.",
    ar: "فشل الطلب. يرجى المحاولة مرة أخرى.",
  },
  "Invalid credentials": {
    fr: "Identifiants invalides",
    ar: "بيانات الدخول غير صحيحة",
  },
  Unauthenticated: {
    fr: "Authentification requise",
    ar: "يرجى تسجيل الدخول للمتابعة",
  },
  Forbidden: {
    fr: "Accès refusé",
    ar: "ليست لديك صلاحية الوصول",
  },
  "The email has already been taken.": {
    fr: "Cette adresse e-mail est déjà utilisée.",
    ar: "البريد الإلكتروني مستخدم بالفعل.",
  },
  "The email has already been taken in this school.": {
    fr: "Cette adresse e-mail est déjà enregistrée dans cette école.",
    ar: "هذا البريد الإلكتروني مسجل مسبقاً في هذه المدرسة.",
  },
  "Network Error": {
    fr: "Erreur réseau. Vérifiez votre connexion.",
    ar: "خطأ في الشبكة. يرجى التحقق من الاتصال.",
  },
  // Hook & Action Notifications / Confirm Dialogs
  "Are you sure?": { fr: "Êtes-vous sûr ?", ar: "هل أنت متأكد؟" },
  "This action cannot be undone.": {
    fr: "Cette action est irréversible.",
    ar: "لا يمكن التراجع عن هذا الإجراء.",
  },
  "You won't be able to revert this!": {
    fr: "Vous ne pourrez pas revenir en arrière !",
    ar: "لن تتمكن من التراجع عن هذا الإجراء!",
  },
  Confirm: { fr: "Confirmer", ar: "تأكيد" },
  Cancel: { fr: "Annuler", ar: "إلغاء" },
  Delete: { fr: "Supprimer", ar: "حذف" },
  Restore: { fr: "Restaurer", ar: "استعادة" },
  Revoke: { fr: "Révoquer", ar: "إلغاء الصلاحية" },
  "Yes, delete it!": { fr: "Oui, supprimer !", ar: "نعم، احذفه!" },
  "Yes, pay it!": { fr: "Oui, confirmer le paiement !", ar: "نعم، تأكيد الدفع!" },
  "Yes, cancel it!": { fr: "Oui, annuler !", ar: "نعم، إلغاء التذكرة!" },
  "Yes, Kill Global AI": { fr: "Oui, désactiver l'IA globale", ar: "نعم، إيقاف الذكاء الاصطناعي العام" },
  "Signed in successfully.": { fr: "Connexion réussie.", ar: "تم تسجيل الدخول بنجاح." },
  "Signed in with Google.": { fr: "Connecté avec Google.", ar: "تم تسجيل الدخول عبر Google." },
  "Registration successful. Please verify your email.": {
    fr: "Inscription réussie. Veuillez vérifier votre e-mail.",
    ar: "تم التسجيل بنجاح. يرجى التحقق من بريدك الإلكتروني.",
  },
  "Email verified successfully.": { fr: "E-mail vérifié avec succès.", ar: "تم التحقق من البريد الإلكتروني بنجاح." },
  "Verification code resent.": { fr: "Code de vérification renvoyé.", ar: "تمت إعادة إرسال رمز التحقق." },
  "Reset code sent to your email.": {
    fr: "Code de réinitialisation envoyé par e-mail.",
    ar: "تم إرسال رمز إعادة التعيين إلى بريدك الإلكتروني.",
  },
  "Password reset successfully.": {
    fr: "Mot de passe réinitialisé avec succès.",
    ar: "تمت إعادة تعيين كلمة المرور بنجاح.",
  },
  "Password updated successfully.": {
    fr: "Mot de passe mis à jour avec succès.",
    ar: "تم تحديث كلمة المرور بنجاح.",
  },
  "Profile updated successfully.": {
    fr: "Profil mis à jour avec succès.",
    ar: "تم تحديث الملف الشخصي بنجاح.",
  },
  "Profile picture updated.": {
    fr: "Photo de profil mise à jour.",
    ar: "تم تحديث صورة الملف الشخصي.",
  },
  "School created successfully": { fr: "École créée avec succès", ar: "تم إنشاء المدرسة بنجاح" },
  "School updated successfully": { fr: "École mise à jour avec succès", ar: "تم تحديث المدرسة بنجاح" },
  "School deleted successfully": { fr: "École supprimée avec succès", ar: "تم حذف المدرسة بنجاح" },
  "Delete school?": { fr: "Supprimer l'école ?", ar: "حذف المدرسة؟" },
  "This will delete the school and all of its departments and landing pages. This action cannot be undone.": {
    fr: "Cela supprimera l'école, tous ses départements et ses pages de destination. Cette action est irréversible.",
    ar: "سيؤدي هذا إلى حذف المدرسة وجميع أقسامها وصفحات الهبوط الخاصة بها. لا يمكن التراجع عن هذا الإجراء.",
  },
  "Department created successfully": { fr: "Département créé avec succès", ar: "تم إنشاء القسم بنجاح" },
  "Department updated successfully": { fr: "Département mis à jour avec succès", ar: "تم تحديث القسم بنجاح" },
  "Department deleted successfully": { fr: "Département supprimé avec succès", ar: "تم حذف القسم بنجاح" },
  "Departments reordered": { fr: "Ordre des départements mis à jour", ar: "تمت إعادة ترتيب الأقسام" },
  "Delete department?": { fr: "Supprimer le département ?", ar: "حذف القسم؟" },
  "This will delete the department and unlink its pages. This action cannot be undone.": {
    fr: "Cela supprimera le département et dissociera ses pages. Cette action est irréversible.",
    ar: "سيؤدي هذا إلى حذف القسم وفك ارتباط صفحاته. لا يمكن التراجع عن هذا الإجراء.",
  },
  "Landing page created successfully": { fr: "Page créée avec succès", ar: "تم إنشاء صفحة الهبوط بنجاح" },
  "Landing page saved": { fr: "Page enregistrée", ar: "تم حفظ صفحة الهبوط" },
  "Landing page deleted successfully": { fr: "Page supprimée avec succès", ar: "تم حذف صفحة الهبوط بنجاح" },
  "Delete landing page?": { fr: "Supprimer cette page ?", ar: "حذف صفحة الهبوط؟" },
  "Draft saved": { fr: "Brouillon enregistré", ar: "تم حفظ المسودة" },
  "Failed to save draft": { fr: "Échec de l'enregistrement du brouillon", ar: "تعذر حفظ المسودة" },
  "Failed to publish landing page": { fr: "Échec de la publication de la page", ar: "تعذر نشر صفحة الهبوط" },
  "Unsaved changes": { fr: "Modifications non enregistrées", ar: "تغييرات غير محفوظة" },
  "You have unsaved draft changes. Leave the studio without saving?": {
    fr: "Vous avez des modifications non enregistrées. Quitter sans enregistrer ?",
    ar: "لديك تغييرات غير محفوظة. هل تريد مغادرة المحرر دون حفظ؟",
  },
  "Leave Studio": { fr: "Quitter le studio", ar: "مغادرة المحرر" },
  "Copied element": { fr: "Élément copié", ar: "تم نسخ العنصر" },
  "Copied style": { fr: "Style copié", ar: "تم نسخ التنسيق" },
  "Page JSON exported": { fr: "JSON de la page exporté", ar: "تم تصدير ملف JSON للصفحة" },
  "Page schema imported": { fr: "Schéma de page importé", ar: "تم استيراد بنية الصفحة" },
  "Failed to parse JSON file": { fr: "Échec de lecture du fichier JSON", ar: "تعذر قراءة ملف JSON" },
  "Failed to restore revision": { fr: "Échec de restauration de la révision", ar: "تعذر استعادة النسخة" },
  "Template has no sections": { fr: "Ce modèle ne contient aucune section", ar: "القالب لا يحتوي على أي أقسام" },
  "Template deleted": { fr: "Modèle supprimé", ar: "تم حذف القالب" },
  "Failed to delete template": { fr: "Échec de suppression du modèle", ar: "تعذر حذف القالب" },
  "Saved to My Templates": { fr: "Enregistré dans Mes modèles", ar: "تم الحفظ في قوالبي" },
  "Apply Template": { fr: "Appliquer le modèle", ar: "تطبيق القالب" },
  "This will replace the current canvas layout with the selected page template.": {
    fr: "Cela remplacera la mise en page actuelle par le modèle sélectionné.",
    ar: "سيتم استبدال تصميم الصفحة الحالي بالقالب المحدد.",
  },
  "This saved template will be permanently removed.": {
    fr: "Ce modèle enregistré sera définitivement supprimé.",
    ar: "سيتم حذف هذا القالب المحفوظ نهائياً.",
  },
  "Contact form submissions are disabled in Editor preview.": {
    fr: "L'envoi du formulaire est désactivé en mode aperçu.",
    ar: "إرسال نموذج التواصل معطل في وضع المعاينة.",
  },
  "Thank you! Your inquiry has been received.": {
    fr: "Merci ! Votre demande a bien été reçue.",
    ar: "شكراً لك! تم استلام رسالتك بنجاح.",
  },
  "User created successfully.": { fr: "Utilisateur créé avec succès.", ar: "تم إنشاء المستخدم بنجاح." },
  "User updated successfully.": { fr: "Utilisateur mis à jour avec succès.", ar: "تم تحديث بيانات المستخدم بنجاح." },
  "User deleted successfully.": { fr: "Utilisateur supprimé avec succès.", ar: "تم حذف المستخدم بنجاح." },
  "Teacher deleted successfully": { fr: "Enseignant supprimé avec succès", ar: "تم حذف الأستاذ بنجاح" },
  "Parent deleted successfully": { fr: "Parent supprimé avec succès", ar: "تم حذف ولي الأمر بنجاح" },
  "Parent added": { fr: "Parent ajouté", ar: "تمت إضافة ولي الأمر" },
  "Parent updated": { fr: "Parent mis à jour", ar: "تم تحديث ولي الأمر" },
  "Level deleted successfully": { fr: "Niveau supprimé avec succès", ar: "تم حذف المستوى بنجاح" },
  "Group added successfully": { fr: "Groupe ajouté avec succès", ar: "تمت إضافة الفوج بنجاح" },
  "Failed to add group": { fr: "Échec de l'ajout du groupe", ar: "تعذرت إضافة الفوج" },
  "Group created": { fr: "Groupe créé", ar: "تم إنشاء الفوج" },
  "Group updated": { fr: "Groupe mis à jour", ar: "تم تحديث الفوج" },
  "Group deleted successfully": { fr: "Groupe supprimé avec succès", ar: "تم حذف الفوج بنجاح" },
  "Group members updated": { fr: "Membres du groupe mis à jour", ar: "تم تحديث أعضاء الفوج" },
  "Group member removed": { fr: "Membre retiré du groupe", ar: "تمت إزالة العضو من الفوج" },
  "Session Updated": { fr: "Séance mise à jour", ar: "تم تحديث الحصة" },
  "Session Deleted": { fr: "Séance supprimée", ar: "تم حذف الحصة" },
  "Action Completed successfully": { fr: "Action terminée avec succès", ar: "تم تنفيذ الإجراء بنجاح" },
  "Presence Sheet Created": { fr: "Feuille de présence créée", ar: "تم إنشاء ورقة الحضور" },
  "Checkouts paid successfully.": { fr: "Paiement validé avec succès.", ar: "تم دفع المستحقات بنجاح." },
  "Session payment recorded.": { fr: "Paiement de séance enregistré.", ar: "تم تسجيل دفع الحصة." },
  "Inscription fee recorded.": { fr: "Frais d'inscription enregistrés.", ar: "تم تسجيل رسوم التسجيل." },
  "Expense added successfully": { fr: "Dépense ajoutée avec succès", ar: "تمت إضافة المصروف بنجاح" },
  "Expense updated successfully": { fr: "Dépense mise à jour avec succès", ar: "تم تحديث المصروف بنجاح" },
  "Expense deleted successfully": { fr: "Dépense supprimée avec succès", ar: "تم حذف المصروف بنجاح" },
  "Delete expense?": { fr: "Supprimer cette dépense ?", ar: "حذف المصروف؟" },
  "Exam opened successfully": { fr: "Examen ouvert avec succès", ar: "تم فتح الامتحان بنجاح" },
  "Exam closed successfully": { fr: "Examen clôturé avec succès", ar: "تم إغلاق الامتحان بنجاح" },
  "Exam created successfully": { fr: "Examen créé avec succès", ar: "تم إنشاء الامتحان بنجاح" },
  "Exam deleted successfully": { fr: "Examen supprimé avec succès", ar: "تم حذف الامتحان بنجاح" },
  "Exam Finished": { fr: "Examen terminé", ar: "انتهى الامتحان" },
  "Do you really want to delete this exam? This action cannot be undone!": {
    fr: "Voulez-vous vraiment supprimer cet examen ? Cette action est irréversible !",
    ar: "هل تريد حقاً حذف هذا الامتحان؟ لا يمكن التراجع عن هذا الإجراء!",
  },
  "Dawarat created successfully": { fr: "Session créée avec succès", ar: "تم إنشاء الدورة بنجاح" },
  "Dawarat updated successfully": { fr: "Session mise à jour avec succès", ar: "تم تحديث الدورة بنجاح" },
  "Dawarat deleted successfully": { fr: "Session supprimée avec succès", ar: "تم حذف الدورة بنجاح" },
  "Amphi created successfully": { fr: "Amphithéâtre créé avec succès", ar: "تم إنشاء المدرج بنجاح" },
  "Amphi updated successfully": { fr: "Amphithéâtre mis à jour avec succès", ar: "تم تحديث المدرج بنجاح" },
  "Amphitheater deleted successfully": { fr: "Amphithéâtre supprimé avec succès", ar: "تم حذف المدرج بنجاح" },
  "Do you really want to delete this amphitheater? This action cannot be undone!": {
    fr: "Voulez-vous vraiment supprimer cet amphithéâtre ? Cette action est irréversible !",
    ar: "هل تريد حقاً حذف هذا المدرج؟ لا يمكن التراجع عن هذا الإجراء!",
  },
  "Client created successfully": { fr: "Client créé avec succès", ar: "تم إنشاء العميل بنجاح" },
  "Client updated successfully": { fr: "Client mis à jour avec succès", ar: "تم تحديث العميل بنجاح" },
  "Client deleted successfully": { fr: "Client supprimé avec succès", ar: "تم حذف العميل بنجاح" },
  "Do you really want to delete this client? This action cannot be undone!": {
    fr: "Voulez-vous vraiment supprimer ce client ? Cette action est irréversible !",
    ar: "هل تريد حقاً حذف هذا العميل؟ لا يمكن التراجع عن هذا الإجراء!",
  },
  "Product created successfully": { fr: "Produit créé avec succès", ar: "تم إنشاء المنتج بنجاح" },
  "Product updated successfully": { fr: "Produit mis à jour avec succès", ar: "تم تحديث المنتج بنجاح" },
  "Product deleted successfully": { fr: "Produit supprimé avec succès", ar: "تم حذف المنتج بنجاح" },
  "Do you really want to delete this product? This action cannot be undone!": {
    fr: "Voulez-vous vraiment supprimer ce produit ? Cette action est irréversible !",
    ar: "هل تريد حقاً حذف هذا المنتج؟ لا يمكن التراجع عن هذا الإجراء!",
  },
  "Order deleted": { fr: "Commande supprimée", ar: "تم حذف الطلب" },
  "Do you really want to delete this order? This action cannot be undone!": {
    fr: "Voulez-vous vraiment supprimer cette commande ? Cette action est irréversible !",
    ar: "هل تريد حقاً حذف هذا الطلب؟ لا يمكن التراجع عن هذا الإجراء!",
  },
  "Post created successfully": { fr: "Article publié avec succès", ar: "تم نشر المقال بنجاح" },
  "Post updated successfully": { fr: "Article mis à jour avec succès", ar: "تم تحديث المقال بنجاح" },
  "Post deleted successfully": { fr: "Article supprimé avec succès", ar: "تم حذف المقال بنجاح" },
  "Do you really want to delete this post? This action cannot be undone!": {
    fr: "Voulez-vous vraiment supprimer cet article ? Cette action est irréversible !",
    ar: "هل تريد حقاً حذف هذا المقال؟ لا يمكن التراجع عن هذا الإجراء!",
  },
  "Ticket created successfully": { fr: "Billet créé avec succès", ar: "تم إنشاء التذكرة بنجاح" },
  "Ticket updated successfully": { fr: "Billet mis à jour avec succès", ar: "تم تحديث التذكرة بنجاح" },
  "Ticket deleted successfully": { fr: "Billet supprimé avec succès", ar: "تم حذف التذكرة بنجاح" },
  "Ticket paid successfully": { fr: "Billet payé avec succès", ar: "تم دفع التذكرة بنجاح" },
  "Ticket canceled successfully": { fr: "Billet annulé avec succès", ar: "تم إلغاء التذكرة بنجاح" },
  "Do you really want to delete this ticket? This action cannot be undone!": {
    fr: "Voulez-vous vraiment supprimer ce billet ? Cette action est irréversible !",
    ar: "هل تريد حقاً حذف هذه التذكرة؟ لا يمكن التراجع عن هذا الإجراء!",
  },
  "Do you really want to mark this ticket as paid? This action cannot be undone!": {
    fr: "Voulez-vous vraiment marquer ce billet comme payé ? Cette action est irréversible !",
    ar: "هل تريد حقاً تأكيد دفع هذه التذكرة؟ لا يمكن التراجع عن هذا الإجراء!",
  },
  "Do you really want to cancel this ticket? This action cannot be undone!": {
    fr: "Voulez-vous vraiment annuler ce billet ? Cette action est irréversible !",
    ar: "هل تريد حقاً إلغاء هذه التذكرة؟ لا يمكن التراجع عن هذا الإجراء!",
  },
  "All notifications marked as seen.": {
    fr: "Toutes les notifications ont été marquées comme lues.",
    ar: "تم تحديد جميع الإشعارات كمقروءة.",
  },
  "Notifications cleared.": { fr: "Notifications effacées.", ar: "تم مسح الإشعارات." },
  "Notification deleted.": { fr: "Notification supprimée.", ar: "تم حذف الإشعار." },
  "Clear read notifications?": { fr: "Effacer les notifications lues ?", ar: "مسح الإشعارات المقروءة؟" },
  "Clear all": { fr: "Tout effacer", ar: "مسح الكل" },
  "This removes notifications you have already seen.": {
    fr: "Cela supprime les notifications déjà consultées.",
    ar: "سيتم حذف الإشعارات التي تمت قراءتها مسبقاً.",
  },
  "Delete notification?": { fr: "Supprimer cette notification ?", ar: "حذف الإشعار؟" },
  "This notification will be permanently removed.": {
    fr: "Cette notification sera définitivement supprimée.",
    ar: "سيتم حذف هذا الإشعار نهائياً.",
  },
  "Inactive sessions cleared.": { fr: "Sessions inactives effacées.", ar: "تم مسح الجلسات غير النشطة." },
  "Clear inactive sessions?": { fr: "Effacer les sessions inactives ?", ar: "مسح الجلسات غير النشطة؟" },
  "Clear sessions": { fr: "Effacer les sessions", ar: "مسح الجلسات" },
  "This will remove all inactive session records.": {
    fr: "Cela supprimera tous les enregistrements de sessions inactives.",
    ar: "سيتم حذف جميع سجلات الجلسات غير النشطة.",
  },
  "Session revoked.": { fr: "Session révoquée.", ar: "تم إنهاء الجلسة." },
  "Revoke this session?": { fr: "Révoquer cette session ?", ar: "إنهاء هذه الجلسة؟" },
  "This device will be signed out.": { fr: "Cet appareil sera déconnecté.", ar: "سيتم تسجيل خروج هذا الجهاز." },
  "AI agent settings saved.": { fr: "Paramètres de l'assistant IA enregistrés.", ar: "تم حفظ إعدادات المساعد الذكي." },
  "Global AI killed.": { fr: "IA globale désactivée.", ar: "تم إيقاف الذكاء الاصطناعي العام." },
  "Global AI resumed.": { fr: "IA globale réactivée.", ar: "تم استئناف الذكاء الاصطناعي العام." },
  "School AI killed.": { fr: "IA de l'école désactivée.", ar: "تم إيقاف الذكاء الاصطناعي للمدرسة." },
  "School AI resumed.": { fr: "IA de l'école réactivée.", ar: "تم استئناف الذكاء الاصطناعي للمدرسة." },
  "User AI access updated.": { fr: "Accès IA de l'utilisateur mis à jour.", ar: "تم تحديث صلاحية الذكاء الاصطناعي للمستخدم." },
  "User AI block lifted.": { fr: "Blocage IA levé.", ar: "تم رفع الحظر عن الذكاء الاصطناعي للمستخدم." },
  "Activate Global AI Kill Switch?": {
    fr: "Activer l'arrêt d'urgence global de l'IA ?",
    ar: "تفعيل الإيقاف الطارئ للذكاء الاصطناعي العام؟",
  },
  "This immediately stops Gemini API calls across ALL schools on the platform.": {
    fr: "Cela arrête immédiatement tous les appels IA sur l'ensemble des écoles de la plateforme.",
    ar: "سيؤدي هذا إلى إيقاف جميع طلبات الذكاء الاصطناعي فوراً عبر جميع المدارس في المنصة.",
  },
  "Pause School AI Assistant?": {
    fr: "Mettre en pause l'assistant IA de l'école ?",
    ar: "إيقاف المساعد الذكي للمدرسة مؤقتاً؟",
  },
  "Kill School AI": { fr: "Suspendre l'IA", ar: "إيقاف الذكاء الاصطناعي" },
  "Visitors will immediately stop triggering Gemini API requests for this school.": {
    fr: "Les visiteurs ne pourront plus déclencher de requêtes IA pour cette école.",
    ar: "سيتوقف الزوار فوراً عن إرسال طلبات للمساعد الذكي في هذه المدرسة.",
  },
  "Restore revision?": { fr: "Restaurer cette révision ?", ar: "استعادة هذه النسخة؟" },
  "Your current draft layout will be replaced with this revision.": {
    fr: "Votre brouillon actuel sera remplacé par cette révision.",
    ar: "سيتم استبدال تصميم المسودة الحالي بهذه النسخة.",
  },
  "Max class members": { fr: "Nombre maximal d'élèves", ar: "الحد الأقصى لعدد الطلاب" },
};

function lookup(map, raw, fallback) {
  if (raw === null || raw === undefined || raw === "") return fallback ?? "—";
  const key = String(raw).trim().toLowerCase();
  const lng = currentLang();
  return map[key]?.[lng] || map[key]?.en || fallback || String(raw);
}

export function translateRole(role) {
  return lookup(ROLE_LABELS, role);
}

export function translateStatus(status) {
  return lookup(STATUS_LABELS, status);
}

export function translatePlan(plan) {
  return lookup(PLAN_LABELS, plan);
}

export function translateScope(scope) {
  return lookup(SCOPE_LABELS, scope);
}

export function translateGender(gender) {
  return lookup(GENDER_LABELS, gender);
}

export function translateDay(day) {
  return lookup(DAY_LABELS, day);
}

export function translateMonth(month) {
  const num = Number(month);
  if (Number.isInteger(num) && MONTH_NAMES[num]) {
    return MONTH_NAMES[num][currentLang()] || String(month);
  }
  const key = String(month || "").trim().toLowerCase();
  const byName = Object.values(MONTH_NAMES).find((m) => m.en.toLowerCase() === key);
  return byName ? byName[currentLang()] : String(month || "—");
}

export function formatCurrency(amount, currency = "DZD") {
  const num = Number(amount);
  const formatted = Number.isFinite(num) ? num.toLocaleString("en-US") : "0";
  const lng = currentLang();
  if (currency === "DZD" && lng === "ar") {
    return `${formatted} د.ج`;
  }
  if (currency === "USD") {
    return `$${formatted}`;
  }
  return `${formatted} ${currency}`;
}

export function translateApiMessage(msg) {
  if (!msg || typeof msg !== "string") return msg;
  const lng = currentLang();
  if (lng === "en") return msg;

  const trimmed = msg.trim();
  if (EXACT_MESSAGES[trimmed]?.[lng]) {
    return EXACT_MESSAGES[trimmed][lng];
  }

  const reqMatch = trimmed.match(/^(.+) is required$/i);
  if (reqMatch) {
    const fieldRaw = reqMatch[1].trim();
    const mappedField = FIELD_LABELS[fieldRaw.toLowerCase()]?.[lng] || fieldRaw;
    return lng === "ar" ? `${mappedField} مطلوب` : `${mappedField} est requis`;
  }

  const numMatch = trimmed.match(/^(.+) must be a number$/i);
  if (numMatch) {
    const fieldRaw = numMatch[1].trim();
    const mappedField = FIELD_LABELS[fieldRaw.toLowerCase()]?.[lng] || fieldRaw;
    return lng === "ar" ? `يجب أن يكون ${mappedField} رقماً` : `${mappedField} doit être un nombre`;
  }

  const gtMatch = trimmed.match(/^(.+) must be greater than 0$/i);
  if (gtMatch) {
    const fieldRaw = gtMatch[1].trim();
    const mappedField = FIELD_LABELS[fieldRaw.toLowerCase()]?.[lng] || fieldRaw;
    return lng === "ar"
      ? `يجب أن يكون ${mappedField} أكبر من 0`
      : `${mappedField} doit être supérieur à 0`;
  }

  const negMatch = trimmed.match(/^(.+) cannot be negative$/i);
  if (negMatch) {
    const fieldRaw = negMatch[1].trim();
    const mappedField = FIELD_LABELS[fieldRaw.toLowerCase()]?.[lng] || fieldRaw;
    return lng === "ar"
      ? `لا يمكن أن يكون ${mappedField} سالباً`
      : `${mappedField} ne peut pas être négatif`;
  }

  const switchedMatch = trimmed.match(/^Switched to (.+)$/i);
  if (switchedMatch) {
    const school = switchedMatch[1].trim();
    return lng === "ar" ? `تم التبديل إلى ${school}` : `Basculé vers ${school}`;
  }

  const insertedMatch = trimmed.match(/^Inserted "(.+)"$/i);
  if (insertedMatch) {
    return lng === "ar" ? `تم إدراج "${insertedMatch[1]}"` : `"${insertedMatch[1]}" inséré`;
  }

  const appliedMatch = trimmed.match(/^Applied template "(.+)"$/i);
  if (appliedMatch) {
    return lng === "ar" ? `تم تطبيق القالب "${appliedMatch[1]}"` : `Modèle "${appliedMatch[1]}" appliqué`;
  }

  const applyConfirmMatch = trimmed.match(/^Apply "(.+)"\?$/i);
  if (applyConfirmMatch) {
    return lng === "ar" ? `تطبيق "${applyConfirmMatch[1]}"؟` : `Appliquer "${applyConfirmMatch[1]}" ?`;
  }

  const delConfirmMatch = trimmed.match(/^Delete "(.+)"\?$/i);
  if (delConfirmMatch) {
    return lng === "ar" ? `حذف "${delConfirmMatch[1]}"؟` : `Supprimer "${delConfirmMatch[1]}" ?`;
  }

  const laravelReq = trimmed.match(/^The (.+) field is required\.?$/i);
  if (laravelReq) {
    const fieldRaw = laravelReq[1].trim();
    const mappedField = FIELD_LABELS[fieldRaw.toLowerCase()]?.[lng] || fieldRaw;
    return lng === "ar" ? `حقل ${mappedField} مطلوب.` : `Le champ ${mappedField} est requis.`;
  }

  const laravelTaken = trimmed.match(/^The (.+) has already been taken\.?$/i);
  if (laravelTaken) {
    const fieldRaw = laravelTaken[1].trim();
    const mappedField = FIELD_LABELS[fieldRaw.toLowerCase()]?.[lng] || fieldRaw;
    return lng === "ar" ? `قيمة ${mappedField} مستخدمة بالفعل.` : `${mappedField} est déjà utilisé.`;
  }

  return msg;
}
