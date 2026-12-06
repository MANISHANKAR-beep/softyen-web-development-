/* Softyen – all shop details and menu data in one place.
   To change a price or add an item, edit this file only. */

const SHOP = {
  name: "Softyen",
  phoneRaw: "919677025238",
  phone: "+91 96770 25238",
  email: "softyenkondithope@gmail.com",
  instagram: "Softyen01",
  address: "# 82, Amman Koil Street, Kondithope, Sowcarpet, Chennai - 600 001"
};

/* Menu sections: [item name, price in rupees, optional note] */
const MENU = [
  {
    id: "softy", group: "Ice Creams", title: "Softy Cup & Cone", emoji: "🍦",
    items: [
      ["Vanilla Cup / Cone", 40],
      ["Chocolate Cup / Cone", 60],
      ["Choco Vanilla Cup / Cone", 60],
      ["Vanilla Dip Cup / Cone", 60],
      ["Choco Vanilla Dip Cup / Cone", 70],
      ["Chococho Dip Cup / Cone", 70]
    ]
  },
  {
    id: "passion", group: "Ice Creams", title: "Passion Cup", emoji: "🍨",
    items: [
      ["Orange Passion", 85], ["Pineapple Passion", 85], ["Blackcurrant Passion", 85],
      ["Fruit Passion", 85], ["Butterscotch Caramel", 85], ["Mango Passion", 85],
      ["Choco Mania", 90], ["Badam Passion", 90], ["Nutty Choco Fudge", 90],
      ["Strawberry Passion", 95], ["Choco Crunch Cup", 95], ["Chocolate Passion", 95],
      ["Nut Butterscotch Crunch", 95], ["Choco Caramel", 95], ["Kiwi Passion", 95],
      ["Litchi Passion", 95], ["Pista Passion Cup", 95], ["Nutty Crunch", 95]
    ]
  },
  {
    id: "waffle", group: "Ice Creams", title: "Waffle Cone", emoji: "🧇",
    items: [
      ["Vanilla Waffle Cone", 70], ["Chocolate Waffle Cone", 90], ["Chocovanilla Waffle Cone", 90],
      ["Vanilla Dip Waffle", 90], ["Mango Mania", 95], ["Choco Crunch", 95],
      ["Pineapple Passion", 95], ["Blackcurrant Passion", 95], ["Strawberry Passion Waffle Cone", 95],
      ["Chocovanilla Dip Waffle", 100], ["Chocochoco Dip Waffle", 100], ["Orange Passion", 100],
      ["Butterscotch", 110], ["Chocolate Passion", 120], ["Fruit Passion", 120],
      ["Litchi Passion", 120], ["Kiwi Passion", 120], ["Chocomania", 120],
      ["Badam Passion", 120], ["Nut Butterscotch Crunch", 120], ["Choco Caramel", 120],
      ["Pista Passion", 120], ["Nutty Crunch", 130], ["Chocomania", 130],
      ["Nutty Choco Fudge", 130], ["Anjeer Passion", 130]
    ]
  },
  {
    id: "falooda", group: "Ice Creams", title: "Faloodas", emoji: "🥛",
    items: [
      ["Mango Falooda", 160], ["Butterscotch Falooda", 160], ["Rose Falooda", 160],
      ["Fruit Falooda", 170], ["Chocolate Falooda", 170], ["Dry Fruit Falooda", 190],
      ["Special Royal Falooda", 210]
    ]
  },
  {
    id: "cakeice", group: "Ice Creams", title: "Cake With Ice Cream", emoji: "🍰",
    items: [
      ["Chocolate Fantasy", 180], ["Butterscotch Fantasy", 180], ["Strawberry Fantasy", 180],
      ["Pineapple Fantasy", 180], ["Black Forest Fantasy", 180], ["Rainbow Fantasy", 180],
      ["Hot Brownie Fantasy", 180], ["Cake & Fruit Fantasy", 180]
    ]
  },
  {
    id: "sundae", group: "Ice Creams", title: "Sundaes", emoji: "🍧",
    items: [
      ["Vanilla Sundae", 170], ["Litchi Passion", 190], ["Mix Fruit Sundae", 190],
      ["Nut Butterscotch Sundae", 190], ["Black Currant Almond", 190], ["Nutty Mania", 190],
      ["Rainbow Sundae", 190], ["Litchi Cherry Passion", 190], ["Strawberry Passion", 190],
      ["Black Currant Passion", 190], ["Nutty Crunch", 190], ["Rainbow Kasata", 190],
      ["Chocolate Sundae", 220]
    ]
  },
  {
    id: "jellos", group: "Ice Creams", title: "Sundae's Jellos", emoji: "🍮",
    items: [
      ["Orange Jellos", 150], ["Strawberry Jellos", 150], ["Double Jellos", 150], ["Pineapple Jellos", 150]
    ]
  },
  {
    id: "family", group: "Ice Creams", title: "Family Bowl", emoji: "🥣",
    items: [
      ["Vanilla", 250], ["Strawberry Passion", 280], ["Blackcurrant Passion", 280],
      ["Fruit Passion", 280], ["Choco Caramel", 280], ["Butterscotch Caramel", 280],
      ["Chocolate, Choco Vanilla", 300], ["Dilight", 300], ["Jellos", 300], ["Nutty Crunch", 300],
      ["Pista Passion", 320], ["Badam Passion", 320], ["Fantasies", 350], ["Chocomania", 350],
      ["Nutty Mania", 350], ["Litchi Passion Caramel", 350], ["Nut Butterscotch Crunch", 350]
    ]
  },
  {
    id: "shakes", group: "Shakes & Drinks", title: "Thick Shakes", emoji: "🥤",
    items: [
      ["Vanilla Shake", 98], ["Mango Shake", 98], ["Rose Shake", 98], ["Coffee Shake", 98],
      ["Strawberry Shake", 98], ["Blackcurrant Shake", 98], ["Litchi Shake", 105],
      ["Pista Shake", 105], ["Kiwi Shake", 105], ["Nut Butterscotch Shake", 105],
      ["Badam Shake", 110], ["Chocolate Shake", 110], ["Chic Choc Shake", 110],
      ["Oreo Shake", 120], ["KitKat Shake", 130]
    ]
  },
  {
    id: "softysoda", group: "Shakes & Drinks", title: "Softy Soda's", emoji: "🫧",
    items: [
      ["Strawberry Ice Cream Soda", 130], ["Blackcurrant Ice Cream Soda", 130], ["Butterscotch Ice Cream Soda", 130]
    ]
  },
  {
    id: "chilledsoda", group: "Shakes & Drinks", title: "Flavoured Chilled Soda", emoji: "🧊",
    items: [
      ["Orange Soda", 50], ["Strawberry Soda", 50], ["Blackcurrant Soda", 50],
      ["Lemon Soda (Sweet)", 50], ["Blueberry Soda", 50]
    ]
  },
  {
    id: "fastfood", group: "Fast Food", title: "Fast Food", emoji: "🍟",
    items: [
      ["Chilli Burger", 120], ["French Fries", 120], ["Smilies (6 pcs)", 120], ["Aloo Tikki (4 pcs)", 120],
      ["Chilli Potato Pops (10 pcs)", 120], ["Cheese Ball (2 pcs)", 120], ["Cheese Corn Nuggets (6 pcs)", 125],
      ["Veg Finger (6 pcs)", 125], ["Paneer Roll (4 pcs)", 130], ["Masala Fries", 130],
      ["Corn Samosa (6 pcs)", 130], ["Peri Peri French Fries", 130], ["Veg Burger", 125],
      ["Cheese Burger", 135], ["Double Cheese Burger", 155]
    ]
  },
  {
    id: "pizza", group: "Fast Food", title: "Pizza", emoji: "🍕",
    items: [
      ["Cheese N Onion", 190], ["Cheese N Capsicum", 190], ["Cheese N Corn", 190],
      ["Tomato Cheese Pizza", 190], ["Mix Veg Pizza", 190], ["Cheese N Tomato", 190],
      ["Paneer N Cheese Pizza", 230], ["Mix Veg Paneer Pizza", 240]
    ]
  },
  {
    id: "sandwich", group: "Fast Food", title: "Sandwiches", emoji: "🥪",
    items: [
      ["Plain Sandwich", 50], ["Cheese Sandwich", 80], ["Chocolate Toast", 100],
      ["Grilled Cheese Toast", 110], ["Grilled Chilli Cheese Toast", 110], ["Veg Cheese Sandwich", 110],
      ["Grilled Mix Veg Toast", 135], ["Grilled Double Decker Toast", 160]
    ]
  },
  {
    id: "combos", group: "Fast Food", title: "Fast Food Combo's", emoji: "🎁",
    items: [
      ["Combo 1", 235, "Cheese Toast, Chilli Potato Pops 5, any flavoured soda"],
      ["Combo 2", 235, "Chilli Cheese Toast, Cheese Corn Nuggets 3, any flavoured soda"],
      ["Combo 3", 235, "Paneer Roll, Aloo Tikki 2, any flavoured soda"],
      ["Combo 4", 255, "Veg Burger, Smilies 3, any flavoured soda"],
      ["Combo 5", 255, "Mixed Veg Toast, Chilli Potato Pops 5, any flavoured soda"],
      ["Combo 6", 255, "Mixed Veg Toast, Aloo Tikki 2, any flavoured soda"],
      ["Combo 7", 255, "Paneer Roll, Chilli Potato Pops 5, any flavoured soda"],
      ["Combo 8", 275, "Double Decker Toast, Cheese Corn Nuggets 3, any flavoured soda"],
      ["Combo 9", 275, "Double Decker Toast, Veg Finger 3, any flavoured soda"],
      ["Combo 10", 275, "Cheese Burger, Veg Finger 3, any flavoured soda"]
    ]
  },
  {
    id: "extras", group: "Fast Food", title: "Extras", emoji: "✨",
    items: [
      ["Cheese", 20], ["Mayonnaise", 20], ["Choco Dips", 30], ["Caramel", 35], ["Jelly", 35],
      ["Mix Fruit", 40], ["Cashew Nuts", 40], ["Choco Chips", 40], ["Waffle", 60]
    ]
  }
];

/* Cakes: [name, price for 1/2 kg, price for 1 kg]. Use null where a size is not sold. */
const CAKES = [
  {
    id: "eggless", title: "Eggless Ice Cakes", sizes: ["½ kg", "1 kg"],
    items: [
      ["Vanilla", 450, 850], ["Strawberry", 495, 950], ["Pineapple", 495, 950], ["Mango", 495, 950],
      ["Butterscotch", 495, 950], ["Blackcurrant", 495, 950], ["Orange", 495, 950],
      ["Irish Coffee", 500, 950], ["Butterscotch Caramel", 550, 1100], ["Blueberry", 500, 1000],
      ["Blackforest", 525, 1000], ["Choco Truffle", 525, 1000], ["Kiwi", 550, 1100],
      ["Lichi", 600, 1200], ["White Forest", 650, 1300], ["Pista Cake", 750, 1500]
    ]
  },
  {
    id: "double", title: "Double Flavours", sizes: ["½ kg", "1 kg"],
    items: [
      ["Hazel Nut", 750, 1500], ["German Blackforest", 750, 1500], ["Choco Rock", 750, 1500],
      ["Strawberry Blackforest", 800, 1600], ["Choco Scotch", 850, 1700], ["Choco Mania", 850, 1700],
      ["Triple Berry", 750, 1500], ["Choco Forest", 550, 1100]
    ]
  },
  {
    id: "special", title: "Softyen Special's", sizes: ["½ kg", "1 kg"],
    items: [
      ["Red Velvet", 950, 1900], ["Death By Chocolate", 750, 1500], ["Nutty Cake", 650, 1300],
      ["Choco Benz", 650, 1300], ["Rainbow", 750, 1500], ["Choco Oreo", 600, 1200],
      ["Strawberry Oreo", 600, 1200], ["Choco Almond", 900, 1800], ["Rasamalai Cake", 850, 1700],
      ["Butterscotch Mania", 600, 1200], ["Lotus Biscoff", 750, 1500]
    ]
  },
  {
    id: "cheesecake", title: "Fresh Fruit Cheese Cake", sizes: ["½ kg", "1 kg"],
    items: [
      ["Lemon Cheese Cake", null, 1500], ["Pineapple Cheese Cake", null, 1500],
      ["Raspberry Cheese Cake", null, 1500], ["Strawberry Cheese Cake", null, 1500],
      ["Blueberry Cheese Cake", null, 1500], ["Mango Cheese Cake", null, 1500]
    ]
  },
  {
    id: "icecream", title: "Ice Cream Cake", sizes: ["½ kg", "1 kg"],
    items: [
      ["Strawberry", null, 1000], ["Chocolate", null, 1000], ["Butterscotch", null, 1000],
      ["Mango", null, 1000], ["Vanilla", null, 1000]
    ]
  },
  {
    id: "small", title: "250 gm Cakes", sizes: ["250 g"], single: true,
    items: [
      ["Blackforest", 375], ["Choco Truffle", 375], ["Strawberry", 350], ["Blackcurrant", 350]
    ]
  }
];

/* Extra charges: [name, price on ½ kg, price on 1 kg].
   Step, Cartoon and Photo Sheet show a single price on the menu card, so they are the same for both sizes. */
const CAKE_EXTRAS = [
  ["Drawing Charge", 250, 500],
  ["Heart Shape Charge", 150, 250],
  ["Step Charge", 250, 250],
  ["Cartoon Shaping", 500, 500],
  ["Photo Sheet", 400, 400]
];
