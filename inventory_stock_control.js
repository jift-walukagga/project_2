
const KNOWN_TYPES = new Set(['RECEIVE', 'ISSUE']);
const PRICE_DECIMAL_PLACES = 2;

class InvalidMovementError extends Error {}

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
  const {validMovements, invalidMovements} = processMovements(movements, products);
  const reportData = computeReportData(validMovements, invalidMovements, products);
  const report = formReport(reportData);
  console.log(report.join('\n'));
}


function processMovements(movements, products) {

  const seenIds = new Set();
  const validMovements = [];
  const invalidMovements = [];
  movements.forEach((movement, index) => {
    try {
      validMovements.push(processMovement(movement, products, seenIds));
    } catch (error) {
      if (!(error instanceof InvalidMovementError)) {
        throw error;
      } else {
        invalidMovements.push({
          recordNumber: index + 1,
          id: error.cause.id,
          reason: error.message
        });
      };  
    };
  });
  return {validMovements, invalidMovements};
}


function processMovement(movement, products, seenIds) {
  const parsedMovement = parseMovement(movement);
  const matchedProduct = products.find(product => product.id === parsedMovement.validatedProductId);
  const movementId = parsedMovement.validatedId;
  if (!matchedProduct) {
    const message = `Unknown product ID: ${parsedMovement.validatedProductId}.`;
    raiseInvalidMovementError(message, movementId);
  };
  if (seenIds.has(movementId)) {
    const message = `Duplicate movement ID: ${movementId}.`;
    raiseInvalidMovementError(message, movementId);
  };
  if (parsedMovement.validatedType === 'RECEIVE') {
    matchedProduct.initialStock += parsedMovement.validatedQuantity;
  } else { 
    processIssue(parsedMovement, matchedProduct);
  };
  seenIds.add(movementId);
  return parsedMovement;
}


function parseMovement(movement) {
  if (typeof movement === "object" && movement !== null && !Array.isArray(movement)) {
    const {id, productId, type, quantity} = movement;
    const validatedId = validateId(id);
    const validatedProductId = validateProductId(productId ,validateId);
    const validatedType = validateType(type, validatedId);
    const validatedQuantity = validateQuantity(quantity, validatedId);
    return  {
      validatedId, validatedProductId, validatedType, validatedQuantity
    };
  } else {
    const message = 'Movement record must be an object.';
    raiseInvalidMovementError(message, undefined);
  };
} 



function raiseInvalidMovementError(message, id) {

    throw new InvalidMovementError(message, {
      cause: {id: id || 'Missing'}
    });
}


function processIssue(receiveMovement, matchedProduct) {

  let currentQuantity = matchedProduct.initialStock;
  const quantityToIssue = receiveMovement.validatedQuantity;
  if (quantityToIssue > currentQuantity) {
    const message = `Insufficient stock. Available: ${currentQuantity}; requested: ${quantityToIssue}.`;
    raiseInvalidMovementError(message, receiveMovement.validatedId);
  };
  matchedProduct.initialStock -= quantityToIssue;
}


function validateId(id) {

  if (
   typeof id === 'string' && 
   String(id).trim() !== ''
  ) {
    return id.trim();
  } else {
    const message = 'Movement ID must be a non-empty string.';
    raiseInvalidMovementError(message, id);
  };
}


function validateProductId(productId, id) {

  if (
   typeof productId === 'string' && 
   String(productId).trim() !== ''
  ) {
    return productId.trim();
  } else {
    const message = 'Product ID must be a non-empty string.';
    raiseInvalidMovementError(message, id);
  };
}


function validateType(type, id) {

  if (KNOWN_TYPES.has(type)) return type;
  const message = `Unsupported movement type: ${type}.`;
  raiseInvalidMovementError(message, id);
}


function validateQuantity(quantity, id) {

  const checks = [Number.isInteger(quantity), Number.isFinite(quantity)];
  if (checks.every(Boolean) && (quantity > 0)) {
    return quantity;
  } else {
      const message = 'Quantity must be a positive integer.';
      raiseInvalidMovementError(message, id);
  };
}


function computeReportData(acceptedMovements, rejectedMovements, products) {

  const productsTracked = products.length;
  const acceptedMovementsNumber = acceptedMovements.length;
  const rejectedMovementsNumber = rejectedMovements.length;
  const movementsReceived =  acceptedMovementsNumber + rejectedMovementsNumber;
  let totalStockReceived = 0; 
  let totalStockIssued = 0;
  acceptedMovements.forEach(movement => {
    if (movement.validatedType === 'RECEIVE') {
      totalStockReceived += movement.validatedQuantity;
    } else {
      totalStockIssued += movement.validatedQuantity;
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
      productsTracked, movementsReceived, acceptedMovementsNumber, 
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
  report.push(`Movements received: ${metrics.movementsReceived}`);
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
    const rejectedMovementsSummary = rejectedMovements.map(
      movement => `Record ${movement.recordNumber} | ID: ${movement.id} | Reason: ${
        movement.reason
      }`
    );
    report.push(...rejectedMovementsSummary);
  } else {
    report.push('No movement was rejected.');
  };
  return report;
}


main();
