const KNOWN_TYPES = new Set(['RECEIVE', 'ISSUE']);
const PRICE_DECIMAL_PLACES = 2;

class InvalidMovementError extends Error {}

class RejectedMovement{
  constructor(recordNumber, movementId, reason){
    this.recordNumber = recordNumber;
    this.movementId = movementId;
    this.reason = reason;
  }
  movementReport(){
    return `Record ${this.recordNumber} | ID: ${this.movementId} | Reason: ${
        this.reason
      }`;
  }
}

class AcceptedMovement{
  constructor(id,  productId, type, quantity) {
    this.validId = id;
    this.validProductId = productId;
    this.validType = type;
    this.validQuantity = quantity;
  }
  isReceive() {
   return (this.validType === 'RECEIVE') ? true : false;
  }
}

class Movement{
  constructor(movementData) {
    if (typeof movementData !== "object" || movementData === null || Array.isArray(movementData)) {
      const message = 'Movement record must be an object.';
      raiseInvalidMovementError(message, undefined);
    }
    this.id = movementData.id;
    this.productId = movementData.productId;
    this.type = movementData.type;
    this.quantity = movementData.quantity;
  }
  #hasValidId() {
    if (
      typeof this.id === 'string' && 
      String(this.id).trim() !== ''
    ) {
      return true;
    } else {
      const message = 'Movement ID must be a non-empty string.';
      raiseInvalidMovementError(message, this.id);
    };
  }
  #hasValidProductID() {
    if (
    typeof this.productId === 'string' && 
    String(this.productId).trim() !== ''
    ) {
      return true;
    } else {
      const message = 'Product ID must be a non-empty string.';
      raiseInvalidMovementError(message, this.id);
    };
  }; 
  #hasValidType()  {
    if (KNOWN_TYPES.has(this.type)) return true;
    const message = `Unsupported movement type: ${this.type}.`;
    raiseInvalidMovementError(message, this.id);
  };
  #hasValidQuantity() {    
    const checks = [Number.isInteger(this.quantity), Number.isFinite(this.quantity)];
    if (checks.every(Boolean) && (this.quantity > 0)) {
      return true;
    } else {
        const message = 'Quantity must be a positive integer.';
        raiseInvalidMovementError(message, this.id);
    };
  }
  
  #idIsNotDuplicate(seenIds) {
    if (seenIds.has(this.id.trim())) {
      const message = `Duplicate movement ID: ${this.id}.`;
      raiseInvalidMovementError(message, this.id);
    } else {
      return true;
    };
  }
  #productMatch(products){
    const matchedProduct = products.find(product => product.id === this.productId.trim());
    if (!matchedProduct) {
    const message = `Unknown product ID: ${this.productId}.`;
    raiseInvalidMovementError(message, this.id);
    } else {
      return matchedProduct;
    };
  }
  #processIssue(matchedProduct) {
    let currentQuantity = matchedProduct.initialStock;
    const quantityToIssue = this.quantity;
    if (quantityToIssue > currentQuantity) {
      const message = `Insufficient stock. Available: ${currentQuantity}; requested: ${quantityToIssue}.`;
      raiseInvalidMovementError(message, this.id);
    };
    matchedProduct.initialStock -= quantityToIssue;
  }
  processMovement(products, seenIds) {
    const checks = [
      this.#hasValidId(),
      this.#hasValidProductID(),
      this.#hasValidType(),
      this.#hasValidQuantity(),
    ];
    if (checks.every(Boolean)) {
      const product = this.#productMatch(products);
      if (this.#idIsNotDuplicate(seenIds)) {
        if (this.type === 'RECEIVE') {
          product.initialStock += this.quantity;
        } else { 
          this.#processIssue(product);
        };
        seenIds.add(this.id.trim());
        return new AcceptedMovement(this.id.trim(), this.productId.trim(), this.type, this.quantity)
        };
    }
  }
}


function main() {

const products = [
  {
    id: "P101",
    name: "Notebook",
    unitPrice: 2500,
    initialStock: 20
  },
  {
    id: "P102",
    name: "Pen",
    unitPrice: 1000,
    initialStock: 50
  },
  {
    id: "P103",
    name: "Backpack",
    unitPrice: 45000,
    initialStock: 8
  },
  {
    id: "P104",
    name: "Desk Lamp",
    unitPrice: 32000,
    initialStock: 5
  },
  {
    id: "P105",
    name: "Water Bottle",
    unitPrice: 12000,
    initialStock: 0
  }
];

const movements = [
  {
    id: "MV001",
    productId: "P101",
    type: "RECEIVE",
    quantity: 10
  },
  {
    id: "MV002",
    productId: "P101",
    type: "ISSUE",
    quantity: 4
  },
  {
    id: "MV003",
    productId: "P102",
    type: "ISSUE",
    quantity: 12
  },
  {
    id: "MV004",
    productId: "P103",
    type: "ISSUE",
    quantity: 2
  },
  {
    id: "MV005",
    productId: "P104",
    type: "ISSUE",
    quantity: 7
  },
  {
    id: "MV006",
    productId: "P105",
    type: "RECEIVE",
    quantity: 15
  },
  {
    id: "MV007",
    productId: "P999",
    type: "RECEIVE",
    quantity: 5
  },
  {
    id: "MV002",
    productId: "P102",
    type: "ISSUE",
    quantity: 3
  },
  {
    id: "MV009",
    productId: "P102",
    type: "RECEIVE",
    quantity: 0
  },
  {
    id: "MV010",
    productId: "P101",
    type: "RETURN",
    quantity: 2
  },
  {
    id: "MV011",
    productId: "P102",
    type: "ISSUE",
    quantity: 38
  },
  {
    id: "MV012",
    productId: "P101",
    type: "ISSUE",
    quantity: 30
  },
  null,
  undefined
  ];
  const {acceptedMovements, rejectedMovements} = processMovements(movements, products);
  const reportData = computeReportData(acceptedMovements, rejectedMovements, products);
  const report = formReport(reportData);
  console.log(report.join('\n'));
}


function raiseInvalidMovementError(message, id) {

    throw new InvalidMovementError(message, {
      cause: {id: id || 'Missing'}
    });
}


function processMovements(rawMovements, products) {

  const seenIds = new Set();
  const acceptedMovements = [];
  const rejectedMovements = [];
  rawMovements.forEach((rawMovement, index) => {
    try {      
      const movement = new Movement(rawMovement);
      acceptedMovements.push(movement.processMovement(products, seenIds));
    } catch (error) {
      if (!(error instanceof InvalidMovementError)) {
        throw error;
      } else { 
        rejectedMovements.push(new RejectedMovement(
          index + 1,
          error.cause.id,
          error.message
        ));
      }; 
    };
  });
  return {acceptedMovements, rejectedMovements};
}


function computeReportData(acceptedMovements, rejectedMovements, products) {

  const productsTracked = products.length;
  const acceptedMovementsNumber = acceptedMovements.length;
  const rejectedMovementsNumber = rejectedMovements.length;
  const movementOperations =  acceptedMovementsNumber + rejectedMovementsNumber;
  let totalStockReceived = 0; 
  let totalStockIssued = 0;
  acceptedMovements.forEach(movement => {
    if (movement.isReceive()) {

      totalStockReceived += movement.validQuantity;
    } else {
      totalStockIssued += movement.validQuantity;
    };
  });
  let totalInventoryValue = 0;
  let outOfStock = 0;
  let lowStock = 0;
  products.forEach(product => {
    const productUnits = product.initialStock;
    totalInventoryValue += ((productUnits * product.unitPrice) || 0);
    if (productUnits <= 5) {
      lowStock ++;
    };
    if (!productUnits) {
      outOfStock ++;
    };
  });
  return {
    products, rejectedMovements,
    metrics: {
      productsTracked, movementOperations, acceptedMovementsNumber, 
      rejectedMovementsNumber, totalStockReceived, totalStockIssued, 
      totalInventoryValue, outOfStock, lowStock
    }
  };
} 


function formatPrices(value) {

  const rounded = Math.round(value * 100) / 100;
  return rounded.toLocaleString('en-US', {
    minimumFractionDigits: PRICE_DECIMAL_PLACES,
    maximumFractionDigits: PRICE_DECIMAL_PLACES
  });
}


function formReport(reportData) {

  const report = []; 
  const {products, rejectedMovements, metrics} = reportData;
  report.push('INVENTORY REPORT');
  report.push('');
  report.push(`Products tracked: ${metrics.productsTracked}`);
  report.push(`Movements received: ${metrics.movementOperations}`);
  report.push(`Accepted movements: ${metrics.acceptedMovementsNumber}`);
  report.push(`Rejected movements: ${metrics.rejectedMovementsNumber}`);
  report.push('');
  report.push('MOVEMENT SUMMARY');
  report.push('');
  report.push(`Total stock received: ${metrics.totalStockReceived} units`);
  report.push(`Total stock issued: ${metrics.totalStockIssued} units`);
  report.push('');
  report.push('CURRENT INVENTORY');
  report.push('');
  if (products.length) {
    const inventorySummary = products.map(
    product => `${product.id} | ${product.name} | ${product.initialStock} units | UGX ${
        formatPrices((product.initialStock * product.unitPrice || 0))
      }`
    );
    report.push(...inventorySummary);
  } else {
    report.push('No products available.')
  };
  report.push('');
  report.push(`Total inventory value: UGX ${formatPrices(metrics.totalInventoryValue)}`);
  report.push('');
  report.push(`Products out of stock: ${metrics.outOfStock}`);
  report.push(`Low-stock products: ${metrics.lowStock}`);
  report.push('');
  report.push('REJECTED MOVEMENTS');
  report.push('');
  if (rejectedMovements.length) {
    rejectedMovements.forEach(movement => report.push(movement.movementReport()));
  } else {
    report.push('No movement was rejected.');
  };
  return report;
}


main();
