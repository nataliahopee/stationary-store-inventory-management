export default [
    { 
        id: "i1",  
        sku: "WRI-PEN2B12",  
        name: "Pensil 2B Pack 12",         //daftar ui
        code: "PEN2B12",
        brand: "BrandA", 
        category_id: 1,
        quantity: 120, 
        description: "Pensil 2B, pack isi 12.", 
        attachments: [
            {
                name: "2b-pencils-1.jpg",
                url: "/images/2b-pencils-1.jpg",
                size: 582000,                       // bytes (example)
                uploadedAt: "2025-03-12T09:50:00Z"  // ISO 8601 preferred
            },
            {
                name: "2b-pencils-2.png",
                url: "/images/2b-pencils-2.png",
                size: 423500,
                uploadedAt: "2025-03-12T09:51:00Z"
            },
            {
                name: "2b-pencils-3.jpg",
                url: "/images/2b-pencils-3.jpg",
                size: 198700,
                uploadedAt: "2025-03-12T09:52:00Z"
            }
        ] 
    },
    { 
        id: "i2", 
        sku: "WRI-PBH", 
        name: "Pulpen Ballpoint Hitam", //daftar ui
        code: "PBH", 
        brand: "BrandB", 
        category_id: 1,
        quantity: 200, 
        description: "Pulpen tinta hitam, standar.", 
        attachments: [] 
    },
    { 
        id: "i3", 
        sku: "WRI-SP", 
        name: "Spidol Permanen", //soft deleted
        code: "SP", 
        brand: "BrandC", 
        category_id: 1,
        quantity: 75,  
        description: "Spidol permanen untuk label.", 
        attachments: [] 
    },
    { 
        id: "i4", 
        sku: "WRI-HS", 
        name: "Highlighter Stabilo (set)", //soft deleted
        code: "HS", 
        brand: "BrandD", 
        category_id: 1,
        quantity: 60,  
        description: "Set highlighter 4 warna.", 
        attachments: [] 
    },

    { 
        id: "i5",
        sku: "PPR-KA480",
        name: "Kertas A4 80gsm (500 lembar)", //daftar ui
        code: "KA480",
        brand: "BrandE",
        category_id: 2,
        quantity: 50,
        description: "Pack kertas A4 80gsm, 500 lembar.",
        attachments: [] 
    },
    { 
        id: "i6",
        sku: "PPR-KHVSA4",
        name: "Kertas HVS A4 (ream)",
        code: "KHVSA4",
        brand: "BrandF",
        category_id: 2,
        quantity: 220,
        description: "Kertas HVS A4 ream.",
        attachments: [] 
    },
    { 
        id: "i7",
        sku: "PPR-LPR",
        name: "Label Printer Roll", //soft deleted
        code: "LPR",
        brand: "BrandG",
        category_id: 2,
        quantity: 40,
        description: "Roll label untuk printer.",
        attachments: [] 
    },

    { 
        id: "i8",
        sku: "ORG-MPA4",
        name: "Map Plastik A4 (10pcs)", //daftar ui
        code: "MPA4",
        brand: "BrandH",
        category_id: 3,
        quantity: 150,
        description: "Map plastik untuk kertas A4.",
        attachments: [] 
    },
    { 
        id: "i9",
        sku: "ORG-FFK",
        name: "Folder File Kartu",  //soft deleted
        code: "FFK",
        brand: "BrandI",
        category_id: 3,
        quantity: 85,
        description: "Folder file dengan index kartu.",
        attachments: [] 
    },
    { 
        id: "i10",
        sku: "ORG-ME",
        name: "Map Expanding / Expander", //daftar ui
        code: "ME",
        brand: "BrandJ",
        category_id: 3,
        quantity: 35,
        description: "Map expander untuk arsip.",
        attachments: [] 
    },

    { 
        id: "i11",
        sku: "TLS-SKB",
        name: "Stapler Kantor Besar", //daftar ui
        code: "SKB",
        brand: "BrandK",
        category_id: 4,
        quantity: 30,
        description: "Stapler kapasitas sedang.",
        attachments: [] 
    },
    { 
        id: "i12",
        sku: "TLS-ISTP",
        name: "Isi Staples No.24/6 (5000)",   //daftar ui
        code: "ISTP",
        brand: "BrandL",
        category_id: 4,
        quantity: 120,
        description: "Isi staples untuk stapler.",
        attachments: [] 
    },
    { 
        id: "i13",
        sku: "TLS-GK",
        name: "Gunting Kertas 8\"",  //daftar ui
        code: "GK",
        brand: "BrandM",
        category_id: 4,
        quantity: 45,
        description: "Gunting kantor, 8 inci.",
        attachments: [] 
    },
    { 
        id: "i14",
        sku: "TLS-LK",
        name: "Lem Kertas",  //daftar ui
        code: "LK",
        brand: "BrandN",
        category_id: 4,
        quantity: 90,
        description: "Glue stick untuk kertas.",
        attachments: [] 
    },

    { 
        id: "i15",
        sku: "OTH-PK",
        name: "Penghapus Karet",  //daftar ui
        code: "PK",
        brand: "BrandO",
        category_id: 5,
        quantity: 15,
        description: "Penghapus karet kecil.",
        attachments: [] 
    },
    { 
        id: "i16",
        sku: "OTH-ST",
        name: "Selotip Transparan",  //daftar ui
        code: "ST",
        brand: "BrandP",
        category_id: 5,
        quantity: 60,
        description: "Selotip roll untuk paket.",
        attachments: [] 
    },
    
    
    // item low stock
    { 
        id: "i17", 
        sku: "WRI-GPB05", 
        name: "Gel Pen Black 0.5",      //daftar ui
        code: "GPB05",  
        brand: "BrandQ", 
        category_id: 1, 
        quantity: 1, 
        description: "Smooth Gel Pen Black 0.5mm.", 
        attachments: [] 
    },
    { 
        id: "i18", 
        sku: "WRI-BP07", 
        name: "Ballpoint Blue 0.7",     //daftar ui
        code: "BP07",  
        brand: "BrandR", 
        category_id: 1, 
        quantity: 3, 
        description: "Smooth Ballpoint Blue 0.7mm.", 
        attachments: [] 
    },
    
    { 
        id: "i19", 
        sku: "PPR-NA540", 
        name: "Notebook A5 40 pages", //daftar ui
        code: "NA540",  
        brand: "BrandS", 
        category_id: 2,      
        quantity: 1, 
        description: "A5 notebook, 40 pages.", 
        attachments: [] 
    },
    { 
        id: "i20", 
        sku: "PPR-CPA4", 
        name: "Copy Paper A4 (500s)", //daftar ui
        code: "CPA4",  
        brand: "BrandT", 
        category_id: 2,      
        quantity: 4, 
        description: "HVS A4 paper 500s.", 
        attachments: [] 
    },

    { 
        id: "i21", 
        sku: "ORG-PFA4", 
        name: "Plastic Folder A4",    //daftar ui
        code: "PFA4",  
        brand: "BrandU", 
        category_id: 3, 
        quantity: 2, 
        description: "Plastic Folder A4.", 
        attachments: [] 
    },

    { 
        id: "i22", 
        sku: "ORG-PMF4", 
        name: "Paper Map F4",         //daftar ui
        code: "PMF4",  
        brand: "BrandP", 
        category_id: 3, 
        quantity: 3, 
        description: "Paper Map F4.", 
        attachments: [] 
    },

    { 
        id: "i23", 
        sku: "TLS-SC7", 
        name: "Scissors 7 inch",      //daftar ui
        code: "SC7",  
        brand: "BrandW", 
        category_id: 4,    
        quantity: 1, 
        description: "Scissors 7 inch.", 
        attachments: [] 
    },

    { 
        id: "i24", 
        sku: "TLS-RL30", 
        name: "Ruler 30cm",            //daftar ui
        code: "RL30",  
        brand: "BrandX", 
        category_id: 4,    
        quantity: 4, 
        description: "Ruler 30cm.", 
        attachments: [] 
    },

    { 
        id: "i25", 
        sku: "OTH-GL15", 
        name: "Glue Stick 15g",       //daftar ui
        code: "GL15",  
        brand: "BrandY", 
        category_id: 5,              
        quantity: 1, 
        description: "Glue Stick 15g.", 
        attachments: [] 
    },

    { 
        id: "i26", 
        sku: "OTH-CT6M", 
        name: "Correction Tape 6m",   //daftar ui
        code: "CT6M",  
        brand: "BrandZ", 
        category_id: 5,              
        quantity: 5, 
        description: "Correction Tape 6m.", 
        attachments: [] 
    },
];
