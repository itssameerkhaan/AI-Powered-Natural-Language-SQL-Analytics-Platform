# Warehouse Container & Preparation Order Analytics Documentation
## 1. Overview

This document provides the complete framework and context for analyzing Warehouse Container and Preparation Order Data. Use this information to generate accurate, efficient, and maintainable warehouse analytics queries.

**System Context:**

- **Database Platform:** MySQL Database
- **Data Type:** Warehouse logistics data including container storage and preparation orders
- **Focus Area:** Container tracking, warehouse location analytics, packaging information, preparation orders, shipment planning, and logistics operations

## 2. Data Architecture & Table Selection Strategy

## Data Structure Overview

The warehouse analytics framework consists of four primary data sources, each serving specific analytical purposes:
**view_container_filter** – Container storage and packaging information
**prep_order_view** – Preparation order and shipment information
**Silo_View** – Silo inventory and silo status information
**Repacking_view** – Repacking and treatment operation information

### 3. Table Selection Strategy

#### When to Use `view_container_filter`
- **Purpose:** Use this table when the user request involves container-level analysis.
- **Use Cases:**
    - Container tracking
    - Container status monitoring
    - Containers by warehouse
    - Containers by location
    - Containers by batch
    - Container packaging analysis
    - Container weight or height analysis
    - Container movement information

- **Key Characteristic:**
This table stores detailed container data including warehouse location, packaging, container status, and physical attributes.


#### When to Use `prep_order_view`
- **Purpose:** Use this table when the user request involves preparation orders or shipment-related analysis.
- **Use Cases:**
    - Preparation order tracking
    - Order shipment information
    - Carrier analysis
    - Transport method analysis
    - Delivery date analysis
    - Order destination analysis
    - Preparation status monitoring

- **Key Characteristic:**
This table stores information related to preparation orders, shipping details, carriers, and delivery planning.

#### When to Use `Silo_View`
- **Purpose:** Use this table when the user request involves silos, silo stock, fill levels, silo batches, or silo locations.
- **Use Cases:**
    - Silo inventory tracking
    - Silo batch lookup
    - Silo quantity analysis
    - Silo fill status monitoring
    - Silo location and bay analysis
    - Material type or grade stored in silos

- **Key Characteristic:**
This view combines silo master, silo process, and silo material data so one row represents a silo record with quantity, batch, bay, location, and operational status details.

#### When to Use `Repacking_view`
- **Purpose:** Use this table when the user request involves repacking, treatment, repacked quantity, or repacking operation tracking.
- **Use Cases:**
    - Repacking record lookup
    - Quantity repacked analysis
    - Repacking batch tracking
    - Repacking order date analysis
    - Repacking activity monitoring

- **Key Characteristic:**
This view stores repacking or treatment workflow records and should be used for questions related to repacking activity rather than containers or preparation orders.

## 4. Table and Column Definitions

#### Table: `view_container_filter`
- **Purpose:** Stores container information used in warehouse operations.
- **Granularity:** One record represents one container.
- **Key Columns for Analysis**
        {
        "table_name": "view_container_filter",
        "description": "Container information used for warehouse storage and tracking",
        "columns": [
            {
            "name": "ID_REFERENCE",
            "data_type": "varchar",
            "description": "Container reference identifier"
            },
            {
            "name": "Z_GRADE",
            "data_type": "varchar",
            "description": "Product grade"
            },
            {
            "name": "ID_CONTENT",
            "data_type": "int",
            "description": "Content identifier"
            },
            {
            "name": "BATCH",
            "data_type": "varchar",
            "description": "Batch number"
            },
            {
            "name": "ID_WAREHOUSE",
            "data_type": "varchar",
            "description": "Warehouse identifier"
            },
            {
            "name": "ID_LOCATION",
            "data_type": "varchar",
            "description": "Warehouse location"
            },
            {
            "name": "ID_PACKAGING",
            "data_type": "varchar",
            "description": "Packaging type"
            },
            {
            "name": "TYPE_CONTAINER",
            "data_type": "int",
            "description": "Container type"
            },
            {
            "name": "ID_CONTAINER",
            "data_type": "varchar",
            "description": "Unique container identifier"
            },
            {
            "name": "ID_CONTAINER_FATHER",
            "data_type": "varchar",
            "description": "Parent container identifier"
            },
            {
            "name": "STATUS_CONTAINER",
            "data_type": "int",
            "description": "Container status"
            },
            {
            "name": "STATUS_MVT",
            "data_type": "int",
            "description": "Movement status"
            },
            {
            "name": "Z_ID_ELLIGIBILITY_WAREHOUSE",
            "data_type": "varchar",
            "description": "Warehouse eligibility identifier"
            },
            {
            "name": "MDATE",
            "data_type": "datetime",
            "description": "Record modification date"
            },
            {
            "name": "MUSERNAME",
            "data_type": "varchar",
            "description": "User who modified the record"
            },
            {
            "name": "VERSION_LOCK",
            "data_type": "int",
            "description": "Version control value"
            },
            {
            "name": "WEIGHT",
            "data_type": "float",
            "description": "Container weight"
            },
            {
            "name": "HEIGHT",
            "data_type": "float",
            "description": "Container height"
            },
            {
            "name": "PLF_ID_CONTAINER",
            "data_type": "varchar",
            "description": "Platform container identifier"
            },
            {
            "name": "DEVICE_INFO",
            "data_type": "varchar",
            "description": "Device information"
            },
            {
            "name": "IS_PROCESS_ORDER",
            "data_type": "varchar",
            "description": "Process order indicator"
            },
            {
            "name": "CONTENT_STATUS_ID",
            "data_type": "int",
            "description": "Content status identifier"
            }
        ]
        }
    

#### Table: `prep_order_view`
- **Purpose:** Stores information related to preparation orders and shipment planning.
- **Granularity:** One record represents one preparation order.
- **Key Columns for Analysis**
        {
        "table_name": "prep_order_view",
        "description": "Preparation order and shipment planning information for warehouse logistics",
        "columns": [
            {
            "name": "ID_PO",
            "data_type": "int",
            "description": "Preparation order identifier"
            },
            {
            "name": "ID_PREP_ORDER",
            "data_type": "varchar",
            "description": "Preparation order number"
            },
            {
            "name": "ID_PREP_ORDER_CUSTOMER",
            "data_type": "varchar",
            "description": "Customer preparation order identifier"
            },
            {
            "name": "ID_PREP_ORDER_L3",
            "data_type": "varchar",
            "description": "Level 3 preparation order identifier"
            },
            {
            "name": "STATUS_PO",
            "data_type": "int",
            "description": "Preparation order status"
            },
            {
            "name": "STATUS_SHIPPING",
            "data_type": "int",
            "description": "Shipping status"
            },
            {
            "name": "TYPE_PO",
            "data_type": "int",
            "description": "Preparation order type"
            },
            {
            "name": "TYPE_PO_STUFFING",
            "data_type": "int",
            "description": "Stuffing type"
            },
            {
            "name": "Z_CONT_SHIP_LINE",
            "data_type": "varchar",
            "description": "Shipping line"
            },
            {
            "name": "Z_ETA_DATE",
            "data_type": "datetime",
            "description": "Estimated arrival date"
            },
            {
            "name": "Z_SABIC_DELIV_ID",
            "data_type": "varchar",
            "description": "Delivery identifier"
            },
            {
            "name": "Z_SABIC_ORDER_ID",
            "data_type": "varchar",
            "description": "Sales order identifier"
            },
            {
            "name": "Z_SHIP_POINT",
            "data_type": "varchar",
            "description": "Shipping point"
            },
            {
            "name": "ID_CARRIER",
            "data_type": "varchar",
            "description": "Carrier identifier"
            },
            {
            "name": "ID_GATE",
            "data_type": "varchar",
            "description": "Gate identifier"
            },
            {
            "name": "ID_LOCATION",
            "data_type": "varchar",
            "description": "Location identifier"
            },
            {
            "name": "MEANS_OF_TRANSPORT",
            "data_type": "varchar",
            "description": "Transport method"
            },
            {
            "name": "TYPE_PALETTISATION",
            "data_type": "int",
            "description": "Palletisation type"
            },
            {
            "name": "DESIRED_DELIVERY_DATE",
            "data_type": "datetime",
            "description": "Desired delivery date"
            },
            {
            "name": "DESIRED_PREPARATION_DATE",
            "data_type": "datetime",
            "description": "Desired preparation date"
            },
            {
            "name": "ORDER_TAKEN_DATE",
            "data_type": "datetime",
            "description": "Order creation date"
            },
            {
            "name": "STATUS_PREP",
            "data_type": "int",
            "description": "Preparation status"
            },
            {
            "name": "URGENCY",
            "data_type": "int",
            "description": "Order urgency"
            },
            {
            "name": "Z_SAP_SHIPMENT_NUMBER",
            "data_type": "varchar",
            "description": "SAP shipment number"
            },
            {
            "name": "Z_DEST",
            "data_type": "varchar",
            "description": "Shipment destination"
            },
            {
            "name": "MDATE",
            "data_type": "datetime",
            "description": "Record modification date"
            },
            {
            "name": "MUSERNAME",
            "data_type": "varchar",
            "description": "User who modified the record"
            },
            {
            "name": "BATCH",
            "data_type": "varchar",
            "description": "Batch identifier"
            }
        ]
        }

#### Table: `Silo_View`
- **Purpose:** Stores silo information used for silo inventory, batch, and operational analysis.
- **Granularity:** One record represents one silo entry.
<!-- - **Source Query Definition**
```sql
SELECT A.ID_SILO, A.BATCH, A.BAY, A.CHARAC_USE, A.COEF_UNIT, A.DENSITY, A.DESCRIPTION_UNIT, A.FEAT_1, A.FEAT_2, A.FEAT_3, A.GRADE, A.ID_COMPANY, A.CONTENT_STATUS_ID, A.ID_GATE, A.ID_REFERENCE, A.ID_LOCATION_SILO,
       A.MDATE, A.MUSERNAME, A.QUANTITY, A.SELL_BY_DATE, A.SILO_NUMBER_L3, A.STATUS_FILL, A.USE_BY_DATE, A.USE_PROCESS_ORDER, A.VERSION_LOCK, B.ID_SILO_SI, B.COEF_DCS_LEVEL, B.DCS_LEVEL, B.DCS_RELEASE,
       B.DCS_MAX_LEVEL, B.DCS_SILO_LOADING_PROCESS, B.ID_SILO AS Expr1, B.ID_SILO_MT, B.ID_PACKING_LINE, B.ID_PROCESS_ORDER, B.LAST_DATA_SEND, B.MDATE AS Expr2, B.MUSERNAME AS Expr3, B.QUANTITY_DCS,
       B.SILO_NUMBER_DCS, B.STATUS_SILO_LOADING, B.VERSION_LOCK AS Expr4, C.ID_SILO_MT AS Expr5, C.ID_SITE, C.MDATE AS Expr6, C.MUSERNAME AS Expr7, C.MATERIAL_TYPE, C.VERSION_LOCK AS Expr8
FROM dbo.SK_WMS_SI_CL_SILO_MT AS C
INNER JOIN dbo.SK_WMS_SI_CL_SILO AS B ON C.ID_SILO_MT = B.ID_SILO_MT
INNER JOIN dbo.SK_WMS_KL_CL_SILO AS A ON B.ID_SILO = A.ID_SILO
``` -->
- **Key Columns for Analysis**
        {
        "table_name": "Silo_View",
        "description": "Silo inventory and operational data including batch, quantity, bay, location, material type, and silo loading status",
        "columns": [
            { "name": "ID_SILO", "data_type": "int", "description": "Silo identifier" },
            { "name": "BATCH", "data_type": "varchar", "description": "Batch stored in silo" },
            { "name": "BAY", "data_type": "varchar", "description": "Bay identifier" },
            { "name": "GRADE", "data_type": "varchar", "description": "Material grade" },
            { "name": "ID_COMPANY", "data_type": "varchar", "description": "Company identifier" },
            { "name": "ID_REFERENCE", "data_type": "varchar", "description": "Reference identifier" },
            { "name": "ID_LOCATION_SILO", "data_type": "varchar", "description": "Silo location identifier" },
            { "name": "QUANTITY", "data_type": "numeric", "description": "Quantity in silo" },
            { "name": "DESCRIPTION_UNIT", "data_type": "varchar", "description": "Quantity unit" },
            { "name": "SILO_NUMBER_L3", "data_type": "varchar", "description": "Level 3 silo number" },
            { "name": "STATUS_FILL", "data_type": "int", "description": "Silo fill status" },
            { "name": "STATUS_SILO_LOADING", "data_type": "int", "description": "Silo loading status" },
            { "name": "MATERIAL_TYPE", "data_type": "varchar", "description": "Material type in silo" },
            { "name": "MDATE", "data_type": "datetime", "description": "Main silo record modification date" },
            { "name": "Expr2", "data_type": "datetime", "description": "Related silo process modification date" }
        ]
        }

#### Table: `Repacking_view`
- **Purpose:** Stores repacking and treatment activity data.
- **Granularity:** One record represents one repacking operation entry.
<!-- - **Source Query Definition**
```sql
SELECT RP.ID_REPACKING, RP.CLEAN_UP_NUMBER, RP.CLEAN_UP_STATUS, RP.ID_COMPANY, RP.ID_FOLDER, RP.ID_SITE, RP.MDATE, RP.MUSERNAME, RP.STATUS_REPACKING, RP.VERSION_LOCK, RPL.ID_REPACKING_LINE,
       RPL.BAG_NUMBER, RPL.BATCH, RPL.CHARAC_USE, RPL.COMMENTARY, RPL.COUNTER_BAG, RPL.COUNTER_ERROR, RPL.COUNTER_FRACTURE, RPL.COUNTER_MET, RPL.COUNTER_UNWEIGHT, RPL.END_BATCH,
       RPL.END_PRODUCTION_DATE, RPL.EXPECTED_DELIVERY_DATE, RPL.FEAT_1, RPL.FEAT_2, RPL.FEAT_3, RPL.ID_DESTINATION_WAREHOUSE, RPL.ID_ELLIGIBILITY_WAREHOUSE, RPL.ID_FOLDER_LINE, RPL.ID_MF_LOCATION,
       RPL.ID_PACKAGING, RPL.ID_PACKING_LINE, RPL.ID_REFERENCE_FROM, RPL.ID_REFERENCE_TO, RPL.ID_REPACKING AS Expr1, RPL.MDATE AS Expr2, RPL.MUSERNAME AS Expr3, RPL.NB_PALLET_TO_CREATE, RPL.ORDER_DATE,
       RPL.QTY_REPACKED, RPL.QTY_TO_REPACK, RPL.QTY_TO_TREAT, RPL.QTY_TREATED, RPL.REJECTION_STATUS, RPL.SELL_BY_DATE, RPL.SILO_NUMBER_L3, RPL.START_BATCH, RPL.START_PRODUCTION_DATE,
       RPL.STATUS_REPACKING_LINE, RPL.TO_NAME, RPL.TYPE_RECEPTION, RPL.TYPE_TREATMENT, RPL.USE_BY_DATE, RPL.VERSION_LOCK AS Expr4, PR.Z_QTY_PRODUCT_CHILD, PR.Z_GRADE,
       dbo.SK_WMS_KL_CONTENT_STATUS.DESCRIPTION AS CONTENT_STATUS, RPL.CONTENT_STATUS_ID
FROM dbo.SK_WMS_SI_CL_REPACKING AS RP
INNER JOIN dbo.SK_WMS_SI_CL_REPACKING_LINE AS RPL ON RP.ID_REPACKING = RPL.ID_REPACKING
LEFT OUTER JOIN dbo.SK_WMS_KL_PRODUCT AS PR ON RPL.ID_REFERENCE_TO = PR.ID_REFERENCE
LEFT OUTER JOIN dbo.SK_WMS_KL_CONTENT_STATUS ON RPL.CONTENT_STATUS_ID = dbo.SK_WMS_KL_CONTENT_STATUS.CONTENT_STATUS_ID
``` -->
- **Key Columns for Analysis**
        {
        "table_name": "Repacking_view",
        "description": "Repacking and treatment process data including repacked quantity, treatment quantity, batch, packaging, silo, status, and operational details",
        "columns": [
            { "name": "ID_REPACKING", "data_type": "int", "description": "Repacking record identifier" },
            { "name": "ID_REPACKING_LINE", "data_type": "int", "description": "Repacking line identifier" },
            { "name": "CLEAN_UP_NUMBER", "data_type": "varchar", "description": "Cleanup number" },
            { "name": "CLEAN_UP_STATUS", "data_type": "int", "description": "Cleanup status" },
            { "name": "BATCH", "data_type": "varchar", "description": "Batch identifier" },
            { "name": "START_BATCH", "data_type": "varchar", "description": "Start batch" },
            { "name": "END_BATCH", "data_type": "varchar", "description": "End batch" },
            { "name": "BAG_NUMBER", "data_type": "varchar", "description": "Bag number" },
            { "name": "ID_PACKAGING", "data_type": "varchar", "description": "Packaging identifier" },
            { "name": "ID_PACKING_LINE", "data_type": "varchar", "description": "Packing line identifier" },
            { "name": "SILO_NUMBER_L3", "data_type": "varchar", "description": "Level 3 silo number" },
            { "name": "ID_REFERENCE_FROM", "data_type": "varchar", "description": "Source reference identifier" },
            { "name": "ID_REFERENCE_TO", "data_type": "varchar", "description": "Target reference identifier" },
            { "name": "Z_GRADE", "data_type": "varchar", "description": "Product grade" },
            { "name": "QTY_REPACKED", "data_type": "numeric", "description": "Quantity repacked" },
            { "name": "QTY_TO_REPACK", "data_type": "numeric", "description": "Quantity planned for repacking" },
            { "name": "QTY_TO_TREAT", "data_type": "numeric", "description": "Quantity planned for treatment" },
            { "name": "QTY_TREATED", "data_type": "numeric", "description": "Quantity treated" },
            { "name": "Z_QTY_PRODUCT_CHILD", "data_type": "numeric", "description": "Child product quantity" },
            { "name": "ORDER_DATE", "data_type": "datetime", "description": "Repacking order date" },
            { "name": "EXPECTED_DELIVERY_DATE", "data_type": "datetime", "description": "Expected delivery date" },
            { "name": "START_PRODUCTION_DATE", "data_type": "datetime", "description": "Production start date" },
            { "name": "END_PRODUCTION_DATE", "data_type": "datetime", "description": "Production end date" },
            { "name": "SELL_BY_DATE", "data_type": "datetime", "description": "Sell by date" },
            { "name": "USE_BY_DATE", "data_type": "datetime", "description": "Use by date" },
            { "name": "STATUS_REPACKING", "data_type": "int", "description": "Repacking header status" },
            { "name": "STATUS_REPACKING_LINE", "data_type": "int", "description": "Repacking line status" },
            { "name": "REJECTION_STATUS", "data_type": "int", "description": "Rejection status" },
            { "name": "TYPE_RECEPTION", "data_type": "varchar", "description": "Reception type" },
            { "name": "TYPE_TREATMENT", "data_type": "varchar", "description": "Treatment type" },
            { "name": "CONTENT_STATUS", "data_type": "varchar", "description": "Content status description" },
            { "name": "CONTENT_STATUS_ID", "data_type": "int", "description": "Content status identifier" },
            { "name": "ID_DESTINATION_WAREHOUSE", "data_type": "varchar", "description": "Destination warehouse identifier" },
            { "name": "ID_MF_LOCATION", "data_type": "varchar", "description": "Manufacturing location identifier" },
            { "name": "MDATE", "data_type": "datetime", "description": "Header modification date" },
            { "name": "Expr2", "data_type": "datetime", "description": "Line modification date" }
        ]
        }
- **Location Interpretation and Normalization Rules**
  The column ID_LOCATION stores warehouse location identifiers using the following format: 19@<LOCATION_CODE>
- Examples of valid values:
    19@B317
    19@COAREA01
    19@ENTRANCE1
    19@SHGATE03
    19@OVERFLOW
- Users may refer to locations using partial names, without the numeric suffix or the prefix.
- Examples of user input:
    B
    COAREA
    ENTRANCE
    SHGATE
    O
- The system must interpret these inputs flexibly and match them with the correct warehouse location values.

**Location Matching Strategy**
- When a user mentions a location in a question, Always apply filtering on the ID_LOCATION column.
- If the user input does not include the prefix, automatically add 19@.
- Use LIKE pattern matching so that all matching locations are included.

**Matching Rules**
    User Input	    SQL Pattern
    B	      -     ID_LOCATION LIKE '19@B%'
    COAREA	  -     ID_LOCATION LIKE '19@COAREA%'
    ENTRANCE  - 	ID_LOCATION LIKE '19@ENTRANCE%'
    SHGATE	  -     ID_LOCATION LIKE '19@SHGATE%'
    O	      -     ID_LOCATION LIKE '19@O%'
    
## 5. Query Generation Best Practices

**Table Selection Rules**
- Use `view_container_filter` for container-related analysis.
- Use `prep_order_view` for preparation order and shipment analysis.
- Use `Silo_View` for silo-related analysis.
- Use `Repacking_view` for repacking-related analysis.
- Select the table that best matches the user request.

**Aggregation Rules**
- Use standard SQL aggregation functions when calculating metrics.
- Common functions:
    COUNT()
    SUM()
    AVG()
    MAX()
    MIN()

- Example pattern
  Count containers grouped by warehouse.
- Grouping Rules
  Whenever aggregation is used, ensure proper grouping.

- Example pattern
  Group container counts by warehouse or location.
- Date Filtering Rules (MySQL)
  Use proper MySQL date functions when filtering by year or date.

- Example pattern
  Filter records by year using the YEAR() function.
- Null Handling
  When performing calculations on numeric columns, handle null values properly using MySQL functions.

- Example pattern
  Use IFNULL(column, 0) when summing numeric values.

### 6. Common Warehouse Analytics Patterns
- Container Analysis
- Common container queries include:
- Total container count
- Containers by warehouse
- Containers by location
- Containers by packaging type
- Container weight analysis
- Warehouse Distribution Analysis
- Analyze containers based on warehouse and storage location.

- Common dimensions:
    Warehouse
    Location
    Packaging
    Batch
    Preparation Order Analysis
    Common preparation order queries include:
    Total preparation orders
    Orders by status
    Orders by destination
    Orders by carrier
    Orders by transport method
    Shipment Analysis
    Shipment analysis focuses on delivery planning and logistics.
    Common dimensions:
    Destination
    Carrier
    Shipping line
    Delivery dates
    Preparation dates

### 7. Example Natural Language Questions and SQL Queries

The following examples demonstrate how natural language questions should be translated into valid MySQL queries using the warehouse data tables.

These examples help ensure correct table selection, column usage, and SQL structure.


**Container Queries**

question :- How many containers exist in the system?
sql :- SELECT COUNT(ID_CONTAINER) AS total_containers FROM view_container_filter;

question :- Show all containers stored in the warehouse.
sql :- SELECT * FROM view_container_filter;

Question :- How many containers are stored in each warehouse?
sql :- SELECT ID_WAREHOUSE, COUNT(ID_CONTAINER) AS total_containers FROM view_container_filter GROUP BY ID_WAREHOUSE ORDER BY total_containers DESC; 

Question :- How many containers are stored in each location?
sql :- SELECT ID_LOCATION, COUNT(ID_CONTAINER) AS total_containers FROM view_container_filter GROUP BY ID_LOCATION ORDER BY total_containers DESC;

Question :- How many containers exist for each packaging type?
sql :- SELECT ID_PACKAGING, COUNT(ID_CONTAINER) AS total_containers FROM view_container_filter GROUP BY ID_PACKAGING ORDER BY
total_containers DESC;

Question :- How many containers belong to each batch?
sql :- SELECT BATCH, COUNT(ID_CONTAINER) AS total_containers FROM view_container_filter GROUP BY BATCH ORDER BY total_containers
DESC;


**Location Based Queries**

Question :- How many containers are stored in location B?
sql :- SELECT COUNT(ID_CONTAINER) FROM view_container_filter WHERE ID_LOCATION LIKE '19@B%';

Question :- Show containers stored in COAREA locations.
sql :- SELECT * FROM view_container_filter WHERE ID_LOCATION LIKE '19@COAREA%';

Question :- How many containers are stored near the warehouse entrance?
sql :- SELECT COUNT(ID_CONTAINER) FROM view_container_filter WHERE ID_LOCATION LIKE '19@ENTRANCE%';

Question :- Show containers stored in SHGATE locations.
sql :- SELECT * FROM view_container_filter WHERE ID_LOCATION LIKE '19@SHGATE%';


**Container Status Queries**

Question :- How many containers exist for each container status?
sql :- SELECT STATUS_CONTAINER, COUNT(ID_CONTAINER) AS total_containers FROM view_container_filter GROUP BY STATUS_CONTAINER ORDER BY total_containers DESC;

Question :- How many containers exist for each movement status?
sql :- SELECT STATUS_MVT, COUNT(ID_CONTAINER) AS total_containers FROM view_container_filter GROUP BY STATUS_MVT ORDER BY
total_containers DESC;


**Weight and Dimension Queries**

Question :- What is the total weight of all containers?
sql :- SELECT SUM(IFNULL(WEIGHT,0)) AS total_weight FROM view_container_filter;

Question :- What is the average container weight?
sql :- SELECT AVG(IFNULL(WEIGHT,0)) AS average_weight FROM view_container_filter;

Question :- What is the average container height?
sql :- SELECT AVG(IFNULL(HEIGHT,0)) AS average_height FROM view_container_filter;

Question :- What is the total container weight grouped by warehouse?
sql :- SELECT ID_WAREHOUSE, SUM(IFNULL(WEIGHT,0)) AS total_weight FROM view_container_filter GROUP BY ID_WAREHOUSE ORDER BY total_weight DESC;


**Time-Based Container Queries**

Question :- How many containers were created today?
sql :- SELECT COUNT(ID_CONTAINER) FROM view_container_filter WHERE DATE(MDATE) = CURDATE();

Question :- How many containers were created in the last 7 days?
sql :- SELECT COUNT(ID_CONTAINER) FROM view_container_filter WHERE MDATE >= DATE_SUB(CURDATE(), INTERVAL 7 DAY);

Question :- How many containers were created this month?
sql :- SELECT COUNT(ID_CONTAINER) FROM view_container_filter WHERE YEAR(MDATE) = YEAR(CURDATE()) AND MONTH(MDATE) = MONTH(CURDATE());

Question :- Show the monthly container creation trend.
sql :- SELECT YEAR(MDATE) AS year, MONTH(MDATE) AS month, COUNT(ID_CONTAINER) AS total_containers FROM view_container_filter GROUP BY YEAR(MDATE), MONTH(MDATE) ORDER BY year, month;


**Preparation Order Queries**

Question :- How many preparation orders exist in the system?
sql :-  SELECT COUNT(ID_PO) FROM prep_order_view;

Question :- How many preparation orders exist for each status?
sql :- SELECT STATUS_PO, COUNT(ID_PO) AS total_orders FROM prep_order_view GROUP BY STATUS_PO ORDER BY total_orders DESC;

Question :- How many preparation orders exist for each shipping status?
sql :- SELECT STATUS_SHIPPING, COUNT(ID_PO) AS total_orders FROM prep_order_view GROUP BY STATUS_SHIPPING ORDER BY total_orders DESC;

Question :- How many preparation orders exist for each destination?
sql :-  SELECT Z_DEST, COUNT(ID_PO) AS total_orders FROM prep_order_view GROUP BY Z_DEST ORDER BY total_orders DESC;

Question :- How many preparation orders are handled by each carrier?
sql :- SELECT ID_CARRIER, COUNT(ID_PO) AS total_orders FROM prep_order_view GROUP BY ID_CARRIER ORDER BY total_orders DESC;

Question :- How many preparation orders exist for each transport method?
sql :- SELECT MEANS_OF_TRANSPORT, COUNT(ID_PO) AS total_orders FROM prep_order_view GROUP BY MEANS_OF_TRANSPORT ORDER BY total_orders DESC;


**Time-Based Preparation Order Queries**

Question :- How many preparation orders were created today?
sql :- SELECT COUNT(ID_PO) FROM prep_order_view WHERE DATE(ORDER_TAKEN_DATE) = CURDATE();

Question :- How many preparation orders were created in the last 7 days?
sql :- SELECT COUNT(ID_PO) FROM prep_order_view WHERE ORDER_TAKEN_DATE >= DATE_SUB(CURDATE(), INTERVAL 7 DAY);

Question :- How many preparation orders were created this month?
sql :- SELECT COUNT(ID_PO) FROM prep_order_view WHERE YEAR(ORDER_TAKEN_DATE) = YEAR(CURDATE()) AND MONTH(ORDER_TAKEN_DATE) = MONTH(CURDATE());

Question :- Show the monthly preparation order trend.
sql :- SELECT YEAR(ORDER_TAKEN_DATE) AS year, MONTH(ORDER_TAKEN_DATE) AS month, COUNT(ID_PO) AS total_orders FROM prep_order_view GROUP BY YEAR(ORDER_TAKEN_DATE), MONTH(ORDER_TAKEN_DATE) ORDER BY year, month;


**Important Note**

When generating SQL queries:
Use view_container_filter for container-related questions.
Use prep_order_view for preparation order and shipment-related questions.
Use Silo_View for silo-related questions.
Use Repacking_view for repacking-related questions.
Ensure correct GROUP BY usage when aggregation functions are used.
Use proper MySQL date functions for time-based filtering.
Use IFNULL() when calculating numeric values to prevent null calculation errors.

### 7. Output Requirements

When generating SQL queries:
- Respond with only the executable SQL query.

Do not include:
- explanations
- comments
- reasoning
- additional formatting
- extra text

The output must be a valid MySQL query ready for execution.

### 8. Error Prevention Guidelines

Follow these rules when generating queries.

    Issue	Prevention
    Invalid aggregation	Always include GROUP BY
    Null numeric values	Use IFNULL() when calculating sums
    Incorrect table selection	Choose the table matching the user request
    Date filtering errors	Use proper MySQL date functions
    Ambiguous column usage	Always reference valid columns from the selected table
