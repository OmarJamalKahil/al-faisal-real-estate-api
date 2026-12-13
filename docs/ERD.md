# مخطط بيانات مكتب الفيصل للعقارات

تصميم مبدئي مستند إلى وثيقة متطلبات النظام، الإصدار 1.1.

```mermaid
erDiagram
    OFFICE ||--o{ ADMIN : has
    ADMIN ||--o{ PROPERTY : publishes
    PROPERTY ||--o{ PROPERTY_IMAGE : has

    OFFICE {
        int id PK
        text name
        text whatsapp_number
        text address
    }
    ADMIN {
        int id PK
        int office_id FK
        text username UK
        text password_hash
    }
    PROPERTY {
        int id PK
        int admin_id FK
        text title
        text offer_type
        text property_type
        text area_name
        decimal area_sqm
        int room_count "optional"
        decimal price
        text description
        decimal latitude "optional"
        decimal longitude "optional"
        text status
        int view_count
    }
    PROPERTY_IMAGE {
        int id PK
        int property_id FK
        text storage_path
        int sort_order
    }
```

- نوع العرض يأخذ إحدى قيم بيع، إيجار، إكساء، استثمار. نوع العقار يأخذ إحدى قيم منزل، محل، أرض.
- حالة العقار متاح، محجوز، مباع، أو مؤجر. يُحفظ إحداثيا الموقع معًا عند تحديده على الخريطة.
- يشير مسار الصورة إلى ملف في Supabase Storage. ويمثل عدّاد المشاهدات إجمالي مشاهدات العقار.
- يحتفظ متصفح الزائر بالمفضلة في LocalStorage. ويجري التواصل مع المكتب وعرض عقار خاص عبر واتساب.
