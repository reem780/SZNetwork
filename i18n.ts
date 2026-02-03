import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

const resources = {
  en: {
    translation: {
      "Dashboard": "Dashboard",
      "Customers": "Customers",
      "Plans": "Plans",
      "Billing": "Billing",
      "Expenses": "Expenses",
      "Settings": "Settings",
      "Logout": "Logout",
      "Total Customers": "Total Customers",
      "Active Subs": "Active Subs",
      "Revenue": "Monthly Revenue",
      "Unpaid": "Unpaid Amount",
      "Login": "Login",
      "Username": "Username",
      "Password": "Password",
      "Add Customer": "Add Customer",
      "Save Customer": "Save Customer",
      "Add Plan": "Add Plan",
      "Subscription Packages": "Subscription Packages",
      "Revenue by Plan": "Revenue by Plan",
      "Plan Distribution": "Plan Distribution",
      "Name": "Name",
      "Phone": "Phone",
      "Plan": "Plan",
      "Value": "Value",
      "Location": "Location",
      "Actions": "Actions",
      "Cancel": "Cancel",
      "Save": "Save",
      "Active Plan": "Active Plan",
      "Edit Plan": "Edit Plan",
      "New Plan": "New Plan"
    }
  },
  ar: {
    translation: {
      "Dashboard": "لوحة التحكم",
      "Customers": "العملاء",
      "Plans": "الباقات",
      "Billing": "الفواتير",
      "Expenses": "النفقات",
      "Settings": "الإعدادات",
      "Logout": "تسجيل خروج",
      "Total Customers": "مجموع العملاء",
      "Active Subs": "اشتراكات نشطة",
      "Revenue": "الإيراد الشهري",
      "Unpaid": "ديون غير مدفوعة",
      "Login": "دخول",
      "Username": "اسم المستخدم",
      "Password": "كلمة المرور",
      "Add Customer": "إضافة عميل",
      "Save Customer": "حفظ العميل",
      "Add Plan": "إضافة باقة",
      "Subscription Packages": "باقات الاشتراك",
      "Revenue by Plan": "الإيرادات حسب الباقة",
      "Plan Distribution": "توزيع الباقات",
      "Name": "الاسم",
      "Phone": "هاتف",
      "Plan": "الباقة",
      "Value": "القيمة",
      "Location": "الموقع",
      "Actions": "إجراءات",
      "Cancel": "إلغاء",
      "Save": "حفظ",
      "Active Plan": "باقة نشطة",
      "Edit Plan": "تعديل الباقة",
      "New Plan": "باقة جديدة"
    }
  }
};

i18n
  .use(initReactI18next)
  .init({
    resources,
    lng: localStorage.getItem('lang') || 'en',
    interpolation: {
      escapeValue: false
    }
  });

export default i18n;