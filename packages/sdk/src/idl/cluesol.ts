/**
 * Program IDL in camelCase format in order to be used in JS/TS.
 *
 * Note that this is only a type helper and is not the actual IDL. The original
 * IDL can be found at `target/idl/cluesol.json`.
 */
export type Cluesol = {
  "address": "DMfyFDwZ6skNapf4X7h9tEcHtdhm2tSUX1mms9vjCoan",
  "metadata": {
    "name": "cluesol",
    "version": "0.1.0",
    "spec": "0.1.0",
    "description": "Cluesol: risk-first perpetuals. Your trading rules, enforced onchain."
  },
  "instructions": [
    {
      "name": "applyPendingPolicy",
      "discriminator": [
        114,
        212,
        19,
        227,
        89,
        199,
        74,
        62
      ],
      "accounts": [
        {
          "name": "owner",
          "signer": true,
          "relations": [
            "profile"
          ]
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "profile",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  114,
                  111,
                  102,
                  105,
                  108,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "owner"
              }
            ]
          }
        }
      ],
      "args": []
    },
    {
      "name": "cancelPendingPolicy",
      "discriminator": [
        153,
        36,
        104,
        200,
        50,
        94,
        207,
        33
      ],
      "accounts": [
        {
          "name": "owner",
          "signer": true,
          "relations": [
            "profile"
          ]
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "profile",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  114,
                  111,
                  102,
                  105,
                  108,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "owner"
              }
            ]
          }
        }
      ],
      "args": []
    },
    {
      "name": "checkCooldown",
      "discriminator": [
        71,
        230,
        235,
        160,
        48,
        8,
        12,
        125
      ],
      "accounts": [
        {
          "name": "profile",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  114,
                  111,
                  102,
                  105,
                  108,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "profile.owner",
                "account": "riskProfile"
              }
            ]
          }
        }
      ],
      "args": []
    },
    {
      "name": "closePosition",
      "discriminator": [
        123,
        134,
        81,
        0,
        49,
        68,
        98,
        98
      ],
      "accounts": [
        {
          "name": "owner",
          "writable": true,
          "signer": true,
          "relations": [
            "profile",
            "position"
          ]
        },
        {
          "name": "config",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "market",
          "writable": true
        },
        {
          "name": "profile",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  114,
                  111,
                  102,
                  105,
                  108,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "owner"
              }
            ]
          }
        },
        {
          "name": "position",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  111,
                  115,
                  105,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "owner"
              },
              {
                "kind": "account",
                "path": "position.id",
                "account": "position"
              }
            ]
          }
        }
      ],
      "args": []
    },
    {
      "name": "createMarket",
      "discriminator": [
        103,
        226,
        97,
        235,
        200,
        188,
        251,
        254
      ],
      "accounts": [
        {
          "name": "admin",
          "writable": true,
          "signer": true,
          "relations": [
            "config"
          ]
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "market",
          "writable": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "args",
          "type": {
            "defined": {
              "name": "createMarketArgs"
            }
          }
        }
      ]
    },
    {
      "name": "deposit",
      "discriminator": [
        242,
        35,
        198,
        137,
        82,
        225,
        242,
        182
      ],
      "accounts": [
        {
          "name": "owner",
          "writable": true,
          "signer": true,
          "relations": [
            "profile"
          ]
        },
        {
          "name": "config",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "profile",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  114,
                  111,
                  102,
                  105,
                  108,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "owner"
              }
            ]
          }
        },
        {
          "name": "vault",
          "writable": true,
          "relations": [
            "config"
          ]
        },
        {
          "name": "collateralMint",
          "relations": [
            "config"
          ]
        },
        {
          "name": "ownerTokenAccount",
          "writable": true
        },
        {
          "name": "tokenProgram"
        }
      ],
      "args": [
        {
          "name": "amount",
          "type": "u64"
        }
      ]
    },
    {
      "name": "executeTrigger",
      "discriminator": [
        158,
        99,
        201,
        137,
        192,
        20,
        236,
        136
      ],
      "accounts": [
        {
          "name": "keeper",
          "docs": [
            "Any keeper may execute a position whose stop-loss, take-profit or",
            "liquidation condition is met at the current on-chain price."
          ],
          "signer": true
        },
        {
          "name": "config",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "market",
          "writable": true
        },
        {
          "name": "owner",
          "writable": true
        },
        {
          "name": "profile",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  114,
                  111,
                  102,
                  105,
                  108,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "position.owner",
                "account": "position"
              }
            ]
          }
        },
        {
          "name": "position",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  111,
                  115,
                  105,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "position.owner",
                "account": "position"
              },
              {
                "kind": "account",
                "path": "position.id",
                "account": "position"
              }
            ]
          }
        }
      ],
      "args": []
    },
    {
      "name": "fundHouse",
      "discriminator": [
        175,
        231,
        49,
        44,
        144,
        102,
        41,
        69
      ],
      "accounts": [
        {
          "name": "signer",
          "writable": true,
          "signer": true
        },
        {
          "name": "config",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "vault",
          "writable": true,
          "relations": [
            "config"
          ]
        },
        {
          "name": "collateralMint",
          "relations": [
            "config"
          ]
        },
        {
          "name": "signerTokenAccount",
          "writable": true
        },
        {
          "name": "tokenProgram"
        }
      ],
      "args": [
        {
          "name": "amount",
          "type": "u64"
        }
      ]
    },
    {
      "name": "initialize",
      "discriminator": [
        175,
        175,
        109,
        31,
        13,
        152,
        155,
        237
      ],
      "accounts": [
        {
          "name": "admin",
          "writable": true,
          "signer": true
        },
        {
          "name": "config",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "collateralMint"
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              }
            ]
          }
        },
        {
          "name": "tokenProgram"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "policyTimelockSecs",
          "type": "i64"
        }
      ]
    },
    {
      "name": "initializeProfile",
      "discriminator": [
        32,
        145,
        77,
        213,
        58,
        39,
        251,
        234
      ],
      "accounts": [
        {
          "name": "owner",
          "writable": true,
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "profile",
          "docs": [
            "`init` (not init_if_needed): a profile can be created exactly once per wallet."
          ],
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  114,
                  111,
                  102,
                  105,
                  108,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "owner"
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "policy",
          "type": {
            "defined": {
              "name": "policyData"
            }
          }
        }
      ]
    },
    {
      "name": "openPosition",
      "discriminator": [
        135,
        128,
        47,
        77,
        15,
        152,
        240,
        49
      ],
      "accounts": [
        {
          "name": "owner",
          "writable": true,
          "signer": true,
          "relations": [
            "profile"
          ]
        },
        {
          "name": "config",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "market",
          "writable": true
        },
        {
          "name": "profile",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  114,
                  111,
                  102,
                  105,
                  108,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "owner"
              }
            ]
          }
        },
        {
          "name": "position",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  111,
                  115,
                  105,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "owner"
              },
              {
                "kind": "account",
                "path": "profile.next_position_id",
                "account": "riskProfile"
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "args",
          "type": {
            "defined": {
              "name": "orderArgs"
            }
          }
        }
      ]
    },
    {
      "name": "setMarketStatus",
      "discriminator": [
        101,
        175,
        83,
        107,
        200,
        141,
        155,
        182
      ],
      "accounts": [
        {
          "name": "admin",
          "signer": true,
          "relations": [
            "config"
          ]
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "market",
          "writable": true
        }
      ],
      "args": [
        {
          "name": "active",
          "type": "bool"
        },
        {
          "name": "oracleAuthority",
          "type": "pubkey"
        }
      ]
    },
    {
      "name": "setPaused",
      "discriminator": [
        91,
        60,
        125,
        192,
        176,
        225,
        166,
        218
      ],
      "accounts": [
        {
          "name": "admin",
          "signer": true,
          "relations": [
            "config"
          ]
        },
        {
          "name": "config",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "paused",
          "type": "bool"
        }
      ]
    },
    {
      "name": "updatePolicy",
      "discriminator": [
        212,
        245,
        246,
        7,
        163,
        151,
        18,
        57
      ],
      "accounts": [
        {
          "name": "owner",
          "signer": true,
          "relations": [
            "profile"
          ]
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "profile",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  114,
                  111,
                  102,
                  105,
                  108,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "owner"
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "policy",
          "type": {
            "defined": {
              "name": "policyData"
            }
          }
        }
      ]
    },
    {
      "name": "updatePrice",
      "discriminator": [
        61,
        34,
        117,
        155,
        75,
        34,
        123,
        208
      ],
      "accounts": [
        {
          "name": "oracleAuthority",
          "signer": true,
          "relations": [
            "market"
          ]
        },
        {
          "name": "market",
          "writable": true
        }
      ],
      "args": [
        {
          "name": "price",
          "type": "u64"
        }
      ]
    },
    {
      "name": "updateStopLoss",
      "discriminator": [
        96,
        202,
        131,
        234,
        203,
        131,
        214,
        194
      ],
      "accounts": [
        {
          "name": "owner",
          "signer": true,
          "relations": [
            "profile",
            "position"
          ]
        },
        {
          "name": "market"
        },
        {
          "name": "profile",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  114,
                  111,
                  102,
                  105,
                  108,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "owner"
              }
            ]
          }
        },
        {
          "name": "position",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  111,
                  115,
                  105,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "owner"
              },
              {
                "kind": "account",
                "path": "position.id",
                "account": "position"
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "newStop",
          "type": "u64"
        }
      ]
    },
    {
      "name": "validateTrade",
      "discriminator": [
        13,
        176,
        248,
        70,
        54,
        239,
        100,
        226
      ],
      "accounts": [
        {
          "name": "profile",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  114,
                  111,
                  102,
                  105,
                  108,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "profile.owner",
                "account": "riskProfile"
              }
            ]
          }
        },
        {
          "name": "market"
        }
      ],
      "args": [
        {
          "name": "args",
          "type": {
            "defined": {
              "name": "orderArgs"
            }
          }
        }
      ]
    },
    {
      "name": "withdraw",
      "discriminator": [
        183,
        18,
        70,
        156,
        148,
        109,
        161,
        34
      ],
      "accounts": [
        {
          "name": "owner",
          "writable": true,
          "signer": true,
          "relations": [
            "profile"
          ]
        },
        {
          "name": "config",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "profile",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  114,
                  111,
                  102,
                  105,
                  108,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "owner"
              }
            ]
          }
        },
        {
          "name": "vault",
          "writable": true,
          "relations": [
            "config"
          ]
        },
        {
          "name": "collateralMint",
          "relations": [
            "config"
          ]
        },
        {
          "name": "ownerTokenAccount",
          "writable": true
        },
        {
          "name": "tokenProgram"
        }
      ],
      "args": [
        {
          "name": "amount",
          "type": "u64"
        }
      ]
    },
    {
      "name": "withdrawHouse",
      "discriminator": [
        226,
        236,
        222,
        156,
        198,
        230,
        70,
        147
      ],
      "accounts": [
        {
          "name": "signer",
          "writable": true,
          "signer": true
        },
        {
          "name": "config",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "vault",
          "writable": true,
          "relations": [
            "config"
          ]
        },
        {
          "name": "collateralMint",
          "relations": [
            "config"
          ]
        },
        {
          "name": "signerTokenAccount",
          "writable": true
        },
        {
          "name": "tokenProgram"
        }
      ],
      "args": [
        {
          "name": "amount",
          "type": "u64"
        }
      ]
    }
  ],
  "accounts": [
    {
      "name": "config",
      "discriminator": [
        155,
        12,
        170,
        224,
        30,
        250,
        204,
        130
      ]
    },
    {
      "name": "market",
      "discriminator": [
        219,
        190,
        213,
        55,
        0,
        227,
        198,
        154
      ]
    },
    {
      "name": "position",
      "discriminator": [
        170,
        188,
        143,
        228,
        122,
        64,
        247,
        208
      ]
    },
    {
      "name": "riskProfile",
      "discriminator": [
        27,
        39,
        66,
        97,
        148,
        136,
        98,
        121
      ]
    }
  ],
  "events": [
    {
      "name": "collateralMoved",
      "discriminator": [
        54,
        113,
        80,
        108,
        2,
        191,
        63,
        112
      ]
    },
    {
      "name": "cooldownActivated",
      "discriminator": [
        81,
        45,
        237,
        125,
        111,
        153,
        99,
        165
      ]
    },
    {
      "name": "cooldownStatus",
      "discriminator": [
        81,
        200,
        184,
        32,
        207,
        8,
        133,
        53
      ]
    },
    {
      "name": "policyUpdated",
      "discriminator": [
        225,
        112,
        112,
        67,
        95,
        236,
        245,
        161
      ]
    },
    {
      "name": "positionClosed",
      "discriminator": [
        157,
        163,
        227,
        228,
        13,
        97,
        138,
        121
      ]
    },
    {
      "name": "positionOpened",
      "discriminator": [
        237,
        175,
        243,
        230,
        147,
        117,
        101,
        121
      ]
    },
    {
      "name": "priceUpdated",
      "discriminator": [
        154,
        72,
        87,
        150,
        246,
        230,
        23,
        217
      ]
    },
    {
      "name": "profileCreated",
      "discriminator": [
        134,
        233,
        199,
        153,
        77,
        206,
        128,
        94
      ]
    },
    {
      "name": "stopLossUpdated",
      "discriminator": [
        147,
        128,
        194,
        155,
        78,
        93,
        110,
        235
      ]
    },
    {
      "name": "tradeValidated",
      "discriminator": [
        133,
        159,
        123,
        145,
        88,
        21,
        116,
        200
      ]
    }
  ],
  "errors": [
    {
      "code": 6000,
      "name": "mathOverflow",
      "msg": "CLUESOL TRADE REJECTED: Arithmetic overflow."
    },
    {
      "code": 6001,
      "name": "invalidSize",
      "msg": "CLUESOL TRADE REJECTED: Invalid position size."
    },
    {
      "code": 6002,
      "name": "cooldownActive",
      "msg": "CLUESOL TRADE REJECTED: Cooldown active."
    },
    {
      "code": 6003,
      "name": "stopLossRequired",
      "msg": "CLUESOL TRADE REJECTED: Stop-loss required."
    },
    {
      "code": 6004,
      "name": "invalidStopLoss",
      "msg": "CLUESOL TRADE REJECTED: Stop-loss is on the wrong side of entry."
    },
    {
      "code": 6005,
      "name": "invalidTakeProfit",
      "msg": "CLUESOL TRADE REJECTED: Take-profit is on the wrong side of entry."
    },
    {
      "code": 6006,
      "name": "insufficientMargin",
      "msg": "CLUESOL TRADE REJECTED: Margin does not cover the maintenance requirement."
    },
    {
      "code": 6007,
      "name": "maxLeverageExceeded",
      "msg": "CLUESOL TRADE REJECTED: Maximum leverage exceeded."
    },
    {
      "code": 6008,
      "name": "tradeRiskExceeded",
      "msg": "CLUESOL TRADE REJECTED: Trade risk exceeds your configured limit."
    },
    {
      "code": 6009,
      "name": "dailyLossLimitReached",
      "msg": "CLUESOL TRADE REJECTED: Daily loss limit reached."
    },
    {
      "code": 6010,
      "name": "dailyRiskExceeded",
      "msg": "CLUESOL TRADE REJECTED: Trade risk exceeds your remaining daily loss allowance."
    },
    {
      "code": 6011,
      "name": "liquidationSafety",
      "msg": "CLUESOL TRADE REJECTED: Liquidation safety requirement not satisfied."
    },
    {
      "code": 6012,
      "name": "invalidPolicy",
      "msg": "Invalid risk policy."
    },
    {
      "code": 6013,
      "name": "slippageExceeded",
      "msg": "CLUESOL TRADE REJECTED: Price moved beyond your acceptable price."
    },
    {
      "code": 6014,
      "name": "paused",
      "msg": "Protocol is paused."
    },
    {
      "code": 6015,
      "name": "marketInactive",
      "msg": "Market is not active."
    },
    {
      "code": 6016,
      "name": "stalePrice",
      "msg": "Oracle price is stale."
    },
    {
      "code": 6017,
      "name": "invalidSide",
      "msg": "Invalid side."
    },
    {
      "code": 6018,
      "name": "insufficientCollateral",
      "msg": "Insufficient free collateral."
    },
    {
      "code": 6019,
      "name": "insufficientHouseLiquidity",
      "msg": "Insufficient house liquidity."
    },
    {
      "code": 6020,
      "name": "triggerNotMet",
      "msg": "No trigger condition is met for this position."
    },
    {
      "code": 6021,
      "name": "stopLossCanOnlyTighten",
      "msg": "Stop-loss can only be moved to reduce risk."
    },
    {
      "code": 6022,
      "name": "noPendingPolicy",
      "msg": "No pending policy."
    },
    {
      "code": 6023,
      "name": "policyTimelocked",
      "msg": "Pending policy is still time-locked."
    },
    {
      "code": 6024,
      "name": "invalidMarketParams",
      "msg": "Invalid market parameters."
    },
    {
      "code": 6025,
      "name": "invalidAmount",
      "msg": "Invalid amount."
    },
    {
      "code": 6026,
      "name": "unauthorized",
      "msg": "Unauthorized."
    }
  ],
  "types": [
    {
      "name": "collateralMoved",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "owner",
            "type": "pubkey"
          },
          {
            "name": "deposit",
            "type": "bool"
          },
          {
            "name": "amount",
            "type": "u64"
          },
          {
            "name": "freeCollateral",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "config",
      "docs": [
        "Global protocol configuration. One per deployment."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "admin",
            "type": "pubkey"
          },
          {
            "name": "collateralMint",
            "docs": [
              "Collateral mint (USDC on devnet: 4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU)."
            ],
            "type": "pubkey"
          },
          {
            "name": "collateralDecimals",
            "type": "u8"
          },
          {
            "name": "vault",
            "docs": [
              "Token account owned by the config PDA holding all user collateral and the house pool."
            ],
            "type": "pubkey"
          },
          {
            "name": "policyTimelockSecs",
            "docs": [
              "Seconds a policy loosening must wait before it can be applied."
            ],
            "type": "i64"
          },
          {
            "name": "houseBalance",
            "docs": [
              "Counterparty pool for the native devnet execution engine (micro-USD)."
            ],
            "type": "u64"
          },
          {
            "name": "totalUserCollateral",
            "docs": [
              "Sum of all users' free + locked collateral (micro-USD). Invariant:",
              "vault.amount >= house_balance + total_user_collateral."
            ],
            "type": "u64"
          },
          {
            "name": "paused",
            "type": "bool"
          },
          {
            "name": "bump",
            "type": "u8"
          },
          {
            "name": "vaultBump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "cooldownActivated",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "owner",
            "type": "pubkey"
          },
          {
            "name": "cooldownUntil",
            "type": "i64"
          },
          {
            "name": "ts",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "cooldownStatus",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "owner",
            "type": "pubkey"
          },
          {
            "name": "active",
            "type": "bool"
          },
          {
            "name": "remainingSecs",
            "type": "i64"
          },
          {
            "name": "consecutiveLosses",
            "type": "u8"
          },
          {
            "name": "dailyRealizedPnl",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "createMarketArgs",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "index",
            "type": "u8"
          },
          {
            "name": "symbol",
            "type": {
              "array": [
                "u8",
                16
              ]
            }
          },
          {
            "name": "oracleAuthority",
            "type": "pubkey"
          },
          {
            "name": "isDemoOracle",
            "type": "bool"
          },
          {
            "name": "initialPrice",
            "type": "u64"
          },
          {
            "name": "maxPriceAgeSecs",
            "type": "u32"
          },
          {
            "name": "takerFeeBps",
            "type": "u16"
          },
          {
            "name": "maintMarginBps",
            "type": "u16"
          },
          {
            "name": "slippageBufferBps",
            "type": "u16"
          },
          {
            "name": "maxLeverageBps",
            "type": "u32"
          },
          {
            "name": "lotSize",
            "type": "u64"
          },
          {
            "name": "minNotional",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "market",
      "docs": [
        "A perpetual market served by Cluesol's native devnet execution engine."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "index",
            "type": "u8"
          },
          {
            "name": "symbol",
            "type": {
              "array": [
                "u8",
                16
              ]
            }
          },
          {
            "name": "oracleAuthority",
            "docs": [
              "Key allowed to push prices. For SOL-PERP this is the keeper that relays",
              "Pyth Hermes prices; for SOL-DEMO it is the demo operator."
            ],
            "type": "pubkey"
          },
          {
            "name": "isDemoOracle",
            "docs": [
              "true = price is set manually by an operator for demonstrations. The UI labels it."
            ],
            "type": "bool"
          },
          {
            "name": "price",
            "type": "u64"
          },
          {
            "name": "priceTs",
            "type": "i64"
          },
          {
            "name": "maxPriceAgeSecs",
            "type": "u32"
          },
          {
            "name": "takerFeeBps",
            "type": "u16"
          },
          {
            "name": "maintMarginBps",
            "type": "u16"
          },
          {
            "name": "slippageBufferBps",
            "type": "u16"
          },
          {
            "name": "maxLeverageBps",
            "type": "u32"
          },
          {
            "name": "lotSize",
            "type": "u64"
          },
          {
            "name": "minNotional",
            "type": "u64"
          },
          {
            "name": "openInterestLong",
            "type": "u64"
          },
          {
            "name": "openInterestShort",
            "type": "u64"
          },
          {
            "name": "active",
            "type": "bool"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "orderArgs",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "side",
            "docs": [
              "0 = long, 1 = short"
            ],
            "type": "u8"
          },
          {
            "name": "size",
            "docs": [
              "Base units, 9 decimals, multiple of the market lot size."
            ],
            "type": "u64"
          },
          {
            "name": "margin",
            "docs": [
              "Position margin in micro-USD (the opening fee is charged on top)."
            ],
            "type": "u64"
          },
          {
            "name": "stopPrice",
            "docs": [
              "0 = none (rejected if the policy requires a stop)."
            ],
            "type": "u64"
          },
          {
            "name": "takeProfitPrice",
            "docs": [
              "0 = none."
            ],
            "type": "u64"
          },
          {
            "name": "acceptablePrice",
            "docs": [
              "Slippage guard for the market order; 0 disables."
            ],
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "policyData",
      "docs": [
        "User-chosen trading rules, as passed to instructions and stored on the profile."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "maxLossPerTrade",
            "type": "u64"
          },
          {
            "name": "maxLeverageBps",
            "type": "u32"
          },
          {
            "name": "dailyLossLimit",
            "type": "u64"
          },
          {
            "name": "maxConsecutiveLosses",
            "type": "u8"
          },
          {
            "name": "cooldownSecs",
            "type": "u32"
          },
          {
            "name": "requireStopLoss",
            "type": "bool"
          },
          {
            "name": "minLiqBufferBps",
            "type": "u16"
          }
        ]
      }
    },
    {
      "name": "policyUpdated",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "owner",
            "type": "pubkey"
          },
          {
            "name": "policy",
            "type": {
              "defined": {
                "name": "policyData"
              }
            }
          },
          {
            "name": "appliedImmediately",
            "docs": [
              "false = loosening; queued until `effective_at`."
            ],
            "type": "bool"
          },
          {
            "name": "effectiveAt",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "position",
      "docs": [
        "An open position. Closed positions are deleted (rent returned to the owner);",
        "their history lives in `PositionClosed` events."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "owner",
            "type": "pubkey"
          },
          {
            "name": "market",
            "type": "pubkey"
          },
          {
            "name": "marketIndex",
            "type": "u8"
          },
          {
            "name": "id",
            "type": "u64"
          },
          {
            "name": "side",
            "docs": [
              "0 = long, 1 = short"
            ],
            "type": "u8"
          },
          {
            "name": "size",
            "type": "u64"
          },
          {
            "name": "entryPrice",
            "type": "u64"
          },
          {
            "name": "margin",
            "type": "u64"
          },
          {
            "name": "openFee",
            "type": "u64"
          },
          {
            "name": "stopPrice",
            "type": "u64"
          },
          {
            "name": "takeProfitPrice",
            "type": "u64"
          },
          {
            "name": "liqPrice",
            "type": "u64"
          },
          {
            "name": "riskAmount",
            "type": "u64"
          },
          {
            "name": "leverageBps",
            "type": "u64"
          },
          {
            "name": "openedAt",
            "type": "i64"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "positionClosed",
      "docs": [
        "0 = manual close, 1 = stop-loss, 2 = take-profit, 3 = liquidation"
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "owner",
            "type": "pubkey"
          },
          {
            "name": "position",
            "type": "pubkey"
          },
          {
            "name": "id",
            "type": "u64"
          },
          {
            "name": "marketIndex",
            "type": "u8"
          },
          {
            "name": "side",
            "type": "u8"
          },
          {
            "name": "size",
            "type": "u64"
          },
          {
            "name": "entryPrice",
            "type": "u64"
          },
          {
            "name": "exitPrice",
            "type": "u64"
          },
          {
            "name": "reason",
            "type": "u8"
          },
          {
            "name": "realizedPnl",
            "type": "i64"
          },
          {
            "name": "payout",
            "type": "u64"
          },
          {
            "name": "closeFee",
            "type": "u64"
          },
          {
            "name": "consecutiveLosses",
            "type": "u8"
          },
          {
            "name": "cooldownUntil",
            "type": "i64"
          },
          {
            "name": "dailyRealizedPnl",
            "type": "i64"
          },
          {
            "name": "keeper",
            "type": "pubkey"
          },
          {
            "name": "ts",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "positionOpened",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "owner",
            "type": "pubkey"
          },
          {
            "name": "position",
            "type": "pubkey"
          },
          {
            "name": "id",
            "type": "u64"
          },
          {
            "name": "marketIndex",
            "type": "u8"
          },
          {
            "name": "side",
            "type": "u8"
          },
          {
            "name": "size",
            "type": "u64"
          },
          {
            "name": "entryPrice",
            "type": "u64"
          },
          {
            "name": "margin",
            "type": "u64"
          },
          {
            "name": "openFee",
            "type": "u64"
          },
          {
            "name": "stopPrice",
            "type": "u64"
          },
          {
            "name": "takeProfitPrice",
            "type": "u64"
          },
          {
            "name": "liqPrice",
            "type": "u64"
          },
          {
            "name": "riskAmount",
            "type": "u64"
          },
          {
            "name": "leverageBps",
            "type": "u64"
          },
          {
            "name": "ts",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "priceUpdated",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "marketIndex",
            "type": "u8"
          },
          {
            "name": "price",
            "type": "u64"
          },
          {
            "name": "ts",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "profileCreated",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "owner",
            "type": "pubkey"
          },
          {
            "name": "policy",
            "type": {
              "defined": {
                "name": "policyData"
              }
            }
          },
          {
            "name": "ts",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "riskProfile",
      "docs": [
        "One per wallet, at PDA [\"profile\", owner]. There is deliberately no",
        "instruction that closes or re-initializes it, so loss streaks, cooldowns and",
        "daily PnL survive reconnects, new browser sessions and new frontends."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "owner",
            "type": "pubkey"
          },
          {
            "name": "policy",
            "type": {
              "defined": {
                "name": "policyData"
              }
            }
          },
          {
            "name": "hasPendingPolicy",
            "type": "bool"
          },
          {
            "name": "pendingPolicy",
            "type": {
              "defined": {
                "name": "policyData"
              }
            }
          },
          {
            "name": "pendingEffectiveAt",
            "type": "i64"
          },
          {
            "name": "dailyRealizedPnl",
            "type": "i64"
          },
          {
            "name": "dayIndex",
            "type": "i64"
          },
          {
            "name": "consecutiveLosses",
            "type": "u8"
          },
          {
            "name": "cooldownUntil",
            "type": "i64"
          },
          {
            "name": "openRisk",
            "type": "u64"
          },
          {
            "name": "openPositions",
            "type": "u16"
          },
          {
            "name": "freeCollateral",
            "type": "u64"
          },
          {
            "name": "lockedCollateral",
            "type": "u64"
          },
          {
            "name": "totalRealizedPnl",
            "type": "i64"
          },
          {
            "name": "totalTrades",
            "type": "u64"
          },
          {
            "name": "totalWins",
            "type": "u64"
          },
          {
            "name": "totalLosses",
            "type": "u64"
          },
          {
            "name": "cooldownsTriggered",
            "type": "u32"
          },
          {
            "name": "nextPositionId",
            "type": "u64"
          },
          {
            "name": "createdAt",
            "type": "i64"
          },
          {
            "name": "updatedAt",
            "type": "i64"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "stopLossUpdated",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "owner",
            "type": "pubkey"
          },
          {
            "name": "position",
            "type": "pubkey"
          },
          {
            "name": "oldStop",
            "type": "u64"
          },
          {
            "name": "newStop",
            "type": "u64"
          },
          {
            "name": "riskAmount",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "tradeValidated",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "owner",
            "type": "pubkey"
          },
          {
            "name": "marketIndex",
            "type": "u8"
          },
          {
            "name": "side",
            "type": "u8"
          },
          {
            "name": "size",
            "type": "u64"
          },
          {
            "name": "entryPrice",
            "type": "u64"
          },
          {
            "name": "riskAmount",
            "type": "u64"
          },
          {
            "name": "leverageBps",
            "type": "u64"
          },
          {
            "name": "liqPrice",
            "type": "u64"
          }
        ]
      }
    }
  ]
};
